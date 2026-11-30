import { Injectable, Logger, Optional } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, MoreThan, FindOptionsWhere } from 'typeorm';
import { AlertDeliveryGate } from '../../alerts/alert-delivery-gate.service';
import { AlertDispatcherService, buildDispatcherUnavailableFallback } from '../../alerts/alert-dispatcher.service';
import { TelegramFormatterService } from '../../alerts/telegram/telegram-formatter.service';
import { TelegramService } from '../../alerts/telegram/telegram.service';
import { FinnhubService } from '../../collectors/finnhub/finnhub.service';
import { Logged } from '../../common/decorators/logged.decorator';
import { errMsg } from '../../common/utils/error-message.util';
import { CorrelationService } from '../../correlation/correlation.service';
import { StoredSignal } from '../../correlation/types/correlation.types';
import { InsiderTrade, Ticker, Alert, AlertRule, SecFiling } from '../../entities';
import { EventType } from '../../events/event-types';
import { captureAlertSnapshot } from '../../price-outcome/sector-snapshot.helper';
import { AzureOpenaiClientService } from '../../sentiment/azure-openai-client.service';
import { TickerProfileService } from '../../ticker-profile/ticker-profile.service';
import { buildForm4Prompt, Form4PromptData } from '../prompts/form4.prompt';
import { scoreToAlertPriority, mapToRuleName } from '../scoring/price-impact.scorer';
import { DailyCapService } from '../services/daily-cap.service';
import { parseGptResponse, SecFilingAnalysis } from '../types/sec-filing-analysis';

/**
 * C-suite whitelist dla boost decyzji (Form4Pipeline + testy jednostkowe).
 * Sprint 16b: zastąpiło broad /\bChief\b/i które matchowało soft roles
 * (Chief Communications/People/Diversity/Marketing/Sustainability Officer —
 * PR/IR/HR bez insider info o finansach firmy).
 *
 * Włączone: Executive/Financial/Operating/Technology/Information/Medical/
 * Scientific/Legal/Accounting Officers, akronimy (CEO/CFO/COO/CTO/CIO/CMO/
 * CSO/CLO), President/Chairman/Vice Chairman, EVP z Finance/Operations/
 * Product/Strategy context, Principal Financial/Accounting Officers.
 *
 * CMO: tu = Chief Medical Officer (krytyczny dla healthcare universe).
 * Chief Marketing Officer explicit wyłączony — decyzja Przemka 17.04.
 */
export const C_SUITE_PATTERNS: readonly RegExp[] = [
  /\bChief\s+(Executive|Financial|Operating|Technology|Information|Medical|Scientific|Legal|Accounting)\s+Officer\b/i,
  /\b(CEO|CFO|COO|CTO|CIO|CMO|CSO|CLO)\b/i,
  // "President" z negative lookbehind — wyklucza "Vice President" / "Senior Vice President" / "Executive Vice President"
  /(?<!Vice\s)(?<!Senior\s)\bPresident\b/i,
  // Chair(man|woman|person) — gender-neutral warianty; stary broad regex `\bChair` w hasCsuite
  // też je łapał, więc ekspansja zamyka TASK-10 bez regresji dla Chairwoman/Chairperson of the Board.
  /\bChair(man|woman|person)\b/i,
  /\bVice\s+Chair(man|woman|person)\b/i,
  /\b(?:EVP|Executive\s+Vice\s+President)[\s,]+.*?(Finance|Operations?|Product|Strategy)\b/i,
  /\bPrincipal\s+(Financial|Accounting)\s+Officer\b/i,
];

export function isCsuiteRole(role: string | null | undefined): boolean {
  // Rola-only, bez fallbacku na nazwę insidera („Harvard hole", zamknięty 02.07.2026):
  // entity 10% owner z „President"/„CSO" w NAZWIE (uczelnie/fundusze w biotechach)
  // matchował wzorce i wchodził do kohorty C-suite BUY (boost ×1.3 + floor HIGH).
  const target = role ?? '';
  return C_SUITE_PATTERNS.some(p => p.test(target));
}

/**
 * Director check dla TASK-02 hard skip gate (non-role SELL).
 * Wychwytuje każdą rolę zawierającą słowo "Director" (Director, Independent Director,
 * Chairman of the Board & Director, Director Emeritus etc.).
 *
 * Nota: "pure Director" w kroku 3 decision tree = Director bez C-suite w tym samym
 * filingu (co-filing Director+CEO NIE jest pure Director — C-suite priorytet).
 * isDirectorRole() samo nie rozróżnia pure vs mixed; ta logika zostaje inline
 * w onInsiderTrade: `isPureDirector = isDirectorRole(role) && !isCsuiteRole(role)`.
 * Od TASK-10 (23.04.2026) używamy tej samej isCsuiteRole whitelist dla obu gate'ów
 * (krok 3 pure Director SELL + krok 4 non-role SELL + krok 7 BUY boost).
 */
export function isDirectorRole(role: string | null | undefined): boolean {
  const target = role ?? '';
  return /\bDirector\b/i.test(target);
}

/**
 * APLS Faza 3 (09.06.2026, doc/APLS-FAZA-2-RESULTS-2026-05-23.md):
 * 6 commercial-stage biotech w observation mode z konserwatywnym progiem.
 * Backtest 24 mies.: BUY $500K+ 7d d=+0.75 p=0.041 (replikuje V5 core d=+0.83),
 * strict tier 7d d=+0.52 p=0.038. SELL nie testowany pozytywnie nigdzie (V5 +
 * APLS) → biotech_apls przetwarza WYŁĄCZNIE BUY >= $500K (oszczędza GPT,
 * utrzymuje czysty obs baseline).
 */
export const APLS_MIN_BUY_VALUE = 500_000;
export const APLS_STRICT_TIER: readonly string[] = ['URGN', 'ARDX', 'MNKD', 'CRSP'];

/**
 * Werdykt 01.09.2026 — tier-2 C-suite dla discovery (pre-rejestracja w KALENDARZU, wpis 01.11).
 * Backtest V5 H2 (C-suite discretionary BUY, 7d): ≥$100K N=25 d=+0.94 hit 80% vs ≥$500K N=17
 * d=+1.08 hit 82% — efekt płaski względem progu, a $500K kosztuje ~1/3 podaży. Forward 01.09:
 * C-suite BUY 8 zdarzeń hit 100%, α +4.9pp, REAL +1% netto; Director-only α −1.4pp → próg
 * obniżony WYŁĄCZNIE dla ról C-suite (isCsuiteRole), Director zostaje na $500K.
 * Dotyczy discovery (pre-filter + kolejne filingi); APLS zostaje na $500K (osobna hipoteza).
 * Kohorta liczona OSOBNO (T2) w sub-gate C-suite (scripts/csuite-gate.sh).
 */
export const OBS_MIN_BUY_VALUE_CSUITE = 100_000;

/**
 * Pakiet 1 fix #1 (09.06.2026): deterministyczny floor priority dla backtest-backed BUY.
 * Discretionary BUY >= $100K od C-suite/Director nie może być zawetowany przez
 * subiektywną ocenę GPT (magnitude/confidence). Case: PODD Weatherman 03.06 Director
 * BUY $497K → GPT magnitude='low'/confidence=0.3 → scoreToAlertPriority null →
 * SKIP_LOW_PRIORITY, brak alertu; bliźniaczy Stonesifer $400K dzień później delivered
 * +4.3% 3d. LLM zjadł 25% deliverable BUY (4. z 4 post-rule). Reguła Form 4 Insider
 * BUY jest backtest-backed (V5 C-suite d=+0.92, Director V4 d=+0.59) — GPT zostaje
 * jako enrichment (conviction, treść), nie bramkarz. Analogia w drugą stronę:
 * Director SELL hard skip też jest deterministyczny.
 */
export const BUY_PRIORITY_FLOOR_MIN_VALUE = 100_000;

/**
 * Pipeline analizy GPT dla transakcji insiderskich (Form 4).
 *
 * Nasłuchuje event NEW_INSIDER_TRADE (jedyny listener po Sprint 16b #3 — AlertEvaluator.onInsiderTrade usunięty).
 * Buduje prompt z kontekstem (rola, 10b5-1, historia 30 dni) i wysyła do GPT.
 * GPT zwraca strukturalną ocenę wpływu na cenę → alert Telegram.
 */
/**
 * Filer-fundusz (encja, nie osoba) — ten sam wzorzec nazw co w narzędziu werdyktu
 * (`scripts/analysis/werdykt-2026-11-01.py`, `scripts/sql/werdykt3-gates.sql`).
 */
const FUND_FILER_RE = /(CAPITAL|FUND|\bLP\b|L\.P\.|LLC|PARTNERS|ADVISORS|MANAGEMENT|HOLDINGS|TRUST)/i;
export function isFundFiler(insiderName: string | null | undefined): boolean {
  return FUND_FILER_RE.test(insiderName ?? '');
}

/**
 * Stop gry real (REGUŁY §5) — od werdyktu #2 (01.11.2026) obowiązuje do odwołania; domyślnie WŁĄCZONY.
 * Zdjęcie stopu (np. po werdykcie #3): `REAL_GAME_STOPPED=false` w `.env` + restart aplikacji.
 */
export function isRealGameStopped(): boolean {
  return (process.env.REAL_GAME_STOPPED ?? 'true').trim().toLowerCase() !== 'false';
}

@Injectable()
export class Form4Pipeline {
  private readonly logger = new Logger(Form4Pipeline.name);

  constructor(
    @InjectRepository(InsiderTrade)
    private readonly tradeRepo: Repository<InsiderTrade>,
    @InjectRepository(SecFiling)
    private readonly filingRepo: Repository<SecFiling>,
    @InjectRepository(Ticker)
    private readonly tickerRepo: Repository<Ticker>,
    @InjectRepository(Alert)
    private readonly alertRepo: Repository<Alert>,
    @InjectRepository(AlertRule)
    private readonly ruleRepo: Repository<AlertRule>,
    private readonly azureOpenai: AzureOpenaiClientService,
    private readonly telegram: TelegramService,
    private readonly formatter: TelegramFormatterService,
    private readonly dailyCap: DailyCapService,
    @Optional() private readonly correlation?: CorrelationService,
    @Optional() private readonly finnhub?: FinnhubService,
    @Optional() private readonly tickerProfile?: TickerProfileService,
    @Optional() private readonly deliveryGate?: AlertDeliveryGate,
    @Optional() private readonly dispatcher?: AlertDispatcherService,
  ) {}

  @OnEvent(EventType.NEW_INSIDER_TRADE)
  @Logged('sec-filings')
  async onInsiderTrade(payload: {
    tradeId: number;
    symbol: string;
    totalValue?: number;
    insiderName?: string;
    insiderRole?: string | null;
    transactionType?: string;
    shares?: number;
    is10b51Plan?: boolean;
    sharesOwnedAfter?: number | null;
    source?: string;
    traceId?: string;
    parentTraceId?: string;
    /** TASK-03: multi-transaction Form 4 grouping. Primary trade (najniższy id w filingu)
     *  dostaje aggregate z całej grupy (insiderName, transactionType, is10b51Plan).
     *  totalValue/shares w payloadzie to już suma. aggregateTradeIds to wszystkie siblings
     *  z tego filing'u włącznie z primary. */
    aggregateCount?: number;
    aggregateTradeIds?: number[];
    /** Liczba różnych posiadaczy (linii własności) w grupie; >1 = kilka podmiotów w jednym filingu. */
    holderCount?: number;
    /** Zakup w ofercie publicznej wg przypisu Form 4 → DB only `offering_participation` (01.12.2026). */
    isOfferingPurchase?: boolean;
  }): Promise<{ action: string; symbol: string; traceId?: string }> {
    // Decision tree (post Sprint 18 TASK-02 + TASK-03, 2026-04-22):
    //
    // TASK-03 (aggregation): gdy collector wykryje multi-transaction Form 4 (N fills tego
    // samego insidera, tego samego typu BUY/SELL w jednym filingu), emituje JEDEN event
    // z primary tradeId + aggregateCount + aggregateTradeIds + zsumowanym totalValue/shares.
    // Pipeline używa tych aggregate values w GPT prompt i telegram message. Siblings są
    // zapisane w DB (historia), ale nie generują osobnych eventów.
    //
    //   1. transactionType in {BUY, SELL} & totalValue >= $100K? else SKIP_*
    //   2. is10b51Plan?                                          → SKIP_10B51_PLAN
    //   3. Pure Director + SELL?                                 → SKIP_DIRECTOR_SELL
    //                                                              (Sprint 15 backtest: anty-sygnał)
    //   4. SELL AND !C-suite AND !Director?                      → SKIP_NON_ROLE_SELL  [TASK-02]
    //                                                              V4 C-suite SELL d≈0 → non-role
    //                                                              SELL tym bardziej. PRZED daily
    //                                                              cap + observation gate: oszczędza
    //                                                              GPT call, blokuje fałszywy
    //                                                              correlation alert przez observation
    //                                                              path (ASX 22.04: GM $152M SELL
    //                                                              → INSIDER_PLUS_OPTIONS fałszywy
    //                                                              CRITICAL w portalu).
    //   5. Daily cap (max 20 GPT/ticker/day)?                    → SKIP_DAILY_CAP
    //   5b. Observation gate (S19-FIX-03): semi obs ticker        → SKIP_OBSERVATION_TICKER
    //       (PRZED GPT; wyjątek biotech_apls — healthcare prompt OK, obs window
    //        Fazy 4 wymaga danych GPT w DB)
    //   5c. APLS Faza 3 (09.06.2026): biotech_apls               → SKIP_APLS_NON_BUY
    //       tylko BUY >= $500K                                    → SKIP_APLS_BELOW_THRESHOLD
    //   5d. Discovery: Director-only BUY (od 02.11.2026)          → SKIP_DISCOVERY_DIRECTOR_ONLY
    //   6. GPT analysis + priority scoring
    //   7. Rule boosts (C-suite BUY ×1.3, Dir BUY ×1.15, healthcare/biotech_apls BUY ×1.2,
    //      APLS strict tier ×1.1)
    //   8. AlertDispatcherService.dispatch() (TASK-01):
    //        observation > sell_no_edge > csuite_sell > cluster_sell > silent > daily_limit
    //        (biotech_apls → isObservationTicker=true → DB-only 'observation')
    //   9. CorrelationService.storeSignal() + schedulePatternCheck()
    //      (skip gdy suppressedBy: sell_no_edge / csuite_sell_no_edge / observation)

    // Filtruj: tylko BUY/SELL > $100K
    if (!payload.totalValue || payload.totalValue < 100_000) {
      return { action: 'SKIP_LOW_VALUE', symbol: payload.symbol, traceId: payload.traceId };
    }
    const ALERTABLE = ['BUY', 'SELL'];
    if (payload.transactionType && !ALERTABLE.includes(payload.transactionType)) {
      return { action: 'SKIP_NOT_ALERTABLE', symbol: payload.symbol, traceId: payload.traceId };
    }

    // Sprint 11: wyfiltruj planowe transakcje 10b5-1 (szum, nie realny sygnał insiderski)
    if (payload.is10b51Plan === true) {
      this.logger.debug(`Form4: ${payload.symbol} ${payload.insiderName ?? '?'} — SKIP 10b5-1 plan`);
      return { action: 'SKIP_10B51_PLAN', symbol: payload.symbol, traceId: payload.traceId };
    }

    // Sprint 15 (backtest): Director SELL = anty-sygnał (68% cena rośnie po SELL).
    // Sprint 16 FLAG #30 fix: pure Director only — co-filing Director+CEO nie jest skipowany
    // (C-suite decision-making obecne, nie traktujemy jako anti-signal).
    // TASK-10 (23.04.2026): stary broad regex `/\bCEO|CFO|COO|CTO|President|Chair|Chief\b/i`
    // zastąpiony przez isCsuiteRole() — ta sama whitelist co linia 325 i kroku 4 SELL (kroki
    // decision tree 3/4/7 używają identycznej definicji C-suite). Broad regex łapał
    // Chief Marketing/Communications/Sustainability Officer (soft roles Sprint 16b excluded)
    // oraz "Vice President" (nie ma negative lookbehind) — tu traktujemy ich co-filing jako
    // pure Director SELL, bo C-suite *decision-making* musi być realny (whitelist-backed).
    const role = payload.insiderRole ?? '';
    const isDirector = isDirectorRole(role);
    const hasCsuite = isCsuiteRole(role);
    const isPureDirector = isDirector && !hasCsuite;
    if (isPureDirector && payload.transactionType === 'SELL') {
      this.logger.debug(`Form4: ${payload.symbol} ${payload.insiderName ?? '?'} — SKIP pure Director SELL (anty-sygnał)`);
      return { action: 'SKIP_DIRECTOR_SELL', symbol: payload.symbol, traceId: payload.traceId };
    }

    // TASK-02 (22.04.2026): hard skip dla non-C-suite, non-Director SELL.
    // V4 backtest H2 SINGLE_CSUITE all_sells N=855 d=-0.002 p=0.95 (zero edge dla C-suite SELL).
    // Non-C-suite SELL (VP, GM, Officer-without-Chief-prefix) ma mniej insider info niż C-suite,
    // więc tym bardziej nie ma edge'u. Hard skip PRZED daily cap i observation gate:
    //  - oszczędza GPT call (daily cap max 20/ticker/day),
    //  - blokuje fałszywy correlation alert generowany przez ścieżkę observation
    //    (ASX 22.04: GM "ASE Inc. Chung-Li Branch" SELL $152M → observation save →
    //     correlation INSIDER_PLUS_OPTIONS → fałszywy CRITICAL -0.70 w portalu).
    // 10% Owner też trafia tu (żadna hipoteza H1-H6 nie testowała — zostaje w skip).
    if (
      payload.transactionType === 'SELL' &&
      !isCsuiteRole(role) &&
      !isDirector
    ) {
      this.logger.debug(
        `Form4: ${payload.symbol} ${payload.insiderName ?? '?'} (${role || 'brak roli'}) — SKIP_NON_ROLE_SELL`,
      );
      return { action: 'SKIP_NON_ROLE_SELL', symbol: payload.symbol, traceId: payload.traceId };
    }

    // Sprawdź daily cap
    if (!(await this.dailyCap.canCallGpt(payload.symbol))) {
      return { action: 'SKIP_DAILY_CAP', symbol: payload.symbol, traceId: payload.traceId };
    }

    try {
      // Pobierz trade z bazy (potrzebujemy pełne dane)
      const trade = await this.tradeRepo.findOne({ where: { id: payload.tradeId } });
      if (!trade) return { action: 'SKIP_NOT_FOUND', symbol: payload.symbol, traceId: payload.traceId };

      // Pobierz ticker info
      const ticker = await this.tickerRepo.findOne({ where: { symbol: payload.symbol } });

      // S19-FIX-03: observation gate PRZED GPT call.
      // Form4 prompt ma hardcoded "SECTOR: Healthcare" + healthcare conviction
      // calibration. Dla semi tickers (Sprint 17 obs mode: AMAT/ASML/MU/etc.)
      // GPT dostaje błędną semantykę sektora, a CorrelationService.storeSignal
      // (linia ~467) i tak by zapisał sygnał do Redis bezwarunkowo —
      // INSIDER_PLUS_OPTIONS / INSIDER_PLUS_8K mogłyby zbudować pattern
      // na brudnym signal. Skip oszczędza GPT cost + zapobiega zanieczyszczeniu
      // korelacji.
      //
      // APLS Faza 3 (09.06.2026): wyjątek dla sector='biotech_apls' — to biotech,
      // więc healthcare prompt jest semantycznie poprawny, a okno obserwacyjne
      // Fazy 4 WYMAGA alertów w DB (conviction + priceAtAlert) do oceny gate'u
      // (>=6 BUY events, hit rate 7d >=60%, median alpha). Telegram dalej
      // zablokowany przez isObservationTicker w AlertDispatcher, a storeSignal
      // skipowany po dispatch (suppressedBy='observation') — czysty correlation
      // baseline zachowany.
      //
      // Pakiet 2 (10.06.2026): identyczny wyjątek dla sector='healthcare_discovery' —
      // tickery auto-zarejestrowane przez Form4DiscoveryService (SIC healthcare/biotech,
      // pre-filter: discretionary BUY >= $500K C-suite/Director, mcap >= $250M).
      // Healthcare prompt semantycznie poprawny (scope sector-wide). Okno obs 30-60d
      // wymaga conviction + priceAtAlert w DB do przyszłego top-N delivery.
      const isAplsTicker = ticker?.sector === 'biotech_apls';
      const isDiscoveryTicker = ticker?.sector === 'healthcare_discovery';
      if (ticker?.observationOnly === true && !isAplsTicker && !isDiscoveryTicker) {
        this.logger.debug(
          `Form4 observation skip: ${payload.symbol} (sector=${ticker.sector ?? 'unknown'}) — ` +
            `bez GPT, bez correlation signal`,
        );
        return { action: 'SKIP_OBSERVATION_TICKER', symbol: payload.symbol, traceId: payload.traceId };
      }

      // APLS Faza 3 + Pakiet 2 discovery: konserwatywny filtr — wyłącznie BUY >= $500K
      // (vs core $100K). SELL: zero edge w V5 i w backteście APLS Faza 2 → skip bez GPT.
      // Dla discovery to defense in depth — collector pre-filtruje to samo przed
      // rejestracją, ale KOLEJNE filingi już zarejestrowanego tickera lecą przez
      // standardowy event flow i muszą trafić w ten sam próg.
      if (isAplsTicker || isDiscoveryTicker) {
        const tierLabel = isAplsTicker ? 'APLS' : 'DISCOVERY';
        if (payload.transactionType !== 'BUY') {
          this.logger.debug(
            `Form4 ${tierLabel} skip: ${payload.symbol} ${payload.transactionType ?? '?'} — obs vertical przetwarza tylko BUY`,
          );
          return {
            action: isAplsTicker ? 'SKIP_APLS_NON_BUY' : 'SKIP_DISCOVERY_NON_BUY',
            symbol: payload.symbol,
            traceId: payload.traceId,
          };
        }
        // Werdykt #2 (01.11.2026, decyzja usera 02.11): Director-only BUY w discovery → skip PRZED GPT.
        // Dane: discovery Director-only 12 alertów, hit 36%, med REAL −5.3%; cała próbka Director-only
        // med REAL −3.5% z CI [−6.4, −0.7] w całości poniżej zera (doc/WERDYKT-EDGE-2026-11-01.md §4).
        // Role mieszane („Director, CEO”) to C-suite → przechodzą. APLS i rdzeń bez zmian.
        if (isDiscoveryTicker && isDirectorRole(payload.insiderRole) && !isCsuiteRole(payload.insiderRole)) {
          this.logger.debug(
            `Form4 DISCOVERY skip: ${payload.symbol} ${payload.insiderName ?? '?'} (${payload.insiderRole ?? '?'}) — Director-only wyłączony (werdykt #2)`,
          );
          return { action: 'SKIP_DISCOVERY_DIRECTOR_ONLY', symbol: payload.symbol, traceId: payload.traceId };
        }
        // Werdykt 01.09.2026: discovery C-suite BUY ≥$100K (tier-2), Director ≥$500K; APLS bez zmian.
        const obsMinValue = isDiscoveryTicker && isCsuiteRole(payload.insiderRole)
          ? OBS_MIN_BUY_VALUE_CSUITE
          : APLS_MIN_BUY_VALUE;
        if ((payload.totalValue ?? 0) < obsMinValue) {
          this.logger.debug(
            `Form4 ${tierLabel} skip: ${payload.symbol} BUY $${Math.round(payload.totalValue ?? 0)} ` +
              `< próg $${obsMinValue} (conservative threshold)`,
          );
          return {
            action: isAplsTicker ? 'SKIP_APLS_BELOW_THRESHOLD' : 'SKIP_DISCOVERY_BELOW_THRESHOLD',
            symbol: payload.symbol,
            traceId: payload.traceId,
          };
        }
      }

      const companyName = ticker?.name ?? payload.symbol;

      // Pobierz historię transakcji (30 dni) tego samego tickera
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 3600_000);
      const recentTrades = await this.tradeRepo.find({
        where: {
          symbol: payload.symbol,
          transactionDate: MoreThan(thirtyDaysAgo),
        },
        order: { transactionDate: 'DESC' },
        take: 20,
      });

      // TASK-03: dla multi-transaction Form 4 używamy aggregate values z payloadu
      // (collector już zsumował grupę). Single-trade filings: aggregate fields pominięte
      // w payloadzie → używamy wartości primary trade (backward compat).
      const isAggregate = (payload.aggregateCount ?? 1) > 1;
      const siblingIds = new Set<number>(payload.aggregateTradeIds ?? [trade.id]);
      const effectiveShares = isAggregate ? (payload.shares ?? Number(trade.shares)) : Number(trade.shares);
      const effectiveValue = isAggregate ? (payload.totalValue ?? Number(trade.totalValue)) : Number(trade.totalValue);
      // Dla aggregate pricePerShare = avg ważone wolumenem; dla single = oryginalna cena.
      const effectivePricePerShare = isAggregate && effectiveShares > 0
        ? effectiveValue / effectiveShares
        : (trade.pricePerShare ? Number(trade.pricePerShare) : null);

      // Buduj dane do promptu
      const parsed: Form4PromptData = {
        insiderName: trade.insiderName,
        insiderRole: trade.insiderRole,
        transactionType: trade.transactionType,
        shares: effectiveShares,
        pricePerShare: effectivePricePerShare,
        totalValue: effectiveValue,
        // Grupa: stan policzony przez kolektor (ostatni wiersz per posiadacz, suma między posiadaczami);
        // wiersz primary to stan tylko pierwszego posiadacza/fill'a (KYMR 30.11.2026: 863k zamiast 12,8M).
        sharesOwnedAfter: isAggregate && payload.sharesOwnedAfter != null
          ? payload.sharesOwnedAfter
          : (trade.sharesOwnedAfter ? Number(trade.sharesOwnedAfter) : null),
        is10b51Plan: trade.is10b51Plan ?? false,
        transactionDate: trade.transactionDate?.toISOString?.() ?? '',
        aggregateCount: payload.aggregateCount,
        holderCount: payload.holderCount,
        isOfferingPurchase: payload.isOfferingPurchase === true,
      };

      // Historia: wykluczamy siblings z tego samego filing'u (są już zsumowane w parsed)
      const recentFilings: Form4PromptData[] = recentTrades
        .filter(t => !siblingIds.has(t.id))
        .map(t => ({
          insiderName: t.insiderName,
          insiderRole: t.insiderRole,
          transactionType: t.transactionType,
          shares: Number(t.shares),
          pricePerShare: t.pricePerShare ? Number(t.pricePerShare) : null,
          totalValue: Number(t.totalValue),
          sharesOwnedAfter: t.sharesOwnedAfter ? Number(t.sharesOwnedAfter) : null,
          is10b51Plan: t.is10b51Plan ?? false,
          transactionDate: t.transactionDate?.toISOString?.() ?? '',
        }));

      // Pobierz profil historyczny tickera (kontekst kalibrujący conviction)
      const signalProfile = await this.tickerProfile?.getSignalProfile(payload.symbol) ?? null;

      // Buduj prompt i wyślij do Claude. `analyzeCustomPrompt` zwraca `any | null` (surowy
      // JSON z VM: string z tekstem GPT albo już sparsowany obiekt) — trzymamy jako `unknown`,
      // walidacja kształtu jest niżej w Zod (parseGptResponse). `Boolean()` zachowuje
      // dokładnie dawną semantykę `!rawResponse` (null = VM offline, '' = pusta odpowiedź).
      const prompt = buildForm4Prompt(payload.symbol, companyName, parsed, recentFilings, signalProfile);
      const rawResponse: unknown = await this.azureOpenai.analyzeCustomPrompt(prompt);
      const hasResponse = Boolean(rawResponse);
      if (!hasResponse) return { action: 'SKIP_VM_OFFLINE', symbol: payload.symbol, traceId: payload.traceId };

      // Waliduj JSON z GPT (Zod)
      // S20-T03 (28.05.2026): usunięty retry `parseGptResponse(JSON.stringify(rawResponse))`
      // po 1st-attempt fail. Retry był no-op: gdy raw=obiekt → 2nd attempt to identyczne
      // wywołanie co 1st (bo 1st już robił JSON.stringify obiektu), zwracał ten sam błąd.
      // Gdy raw=string → 2nd robił JSON.stringify(string) = string w cudzysłowach, prawie
      // pewny fail Zoda. Nie ratował żadnego przypadku. NIE dodawaj re-promptu GPT —
      // to decyzja kosztowa (osobny task).
      let analysis: SecFilingAnalysis;
      try {
        analysis = parseGptResponse(
          typeof rawResponse === 'string' ? rawResponse : JSON.stringify(rawResponse),
        );
      } catch (err) {
        this.logger.error(
          `Form4 GPT invalid JSON for ${payload.symbol}: ${errMsg(err)} — pomijam`,
        );
        return { action: 'SKIP_INVALID_JSON', symbol: payload.symbol, traceId: payload.traceId };
      }

      // Safety net: jeśli GPT zwrócił conviction z odwróconym znakiem (np. SELL +0.90),
      // skoryguj na podstawie price_impact.direction (GPT zawsze ustawia direction poprawnie)
      const directionFromGpt = analysis.price_impact.direction;
      if (directionFromGpt === 'negative' && analysis.conviction > 0) {
        this.logger.warn(
          `Form4 conviction sign fix: ${payload.symbol} ${parsed.transactionType} ` +
            `conviction ${analysis.conviction} → ${-analysis.conviction} (direction=negative)`,
        );
        analysis.conviction = -analysis.conviction;
      } else if (directionFromGpt === 'positive' && analysis.conviction < 0) {
        this.logger.warn(
          `Form4 conviction sign fix: ${payload.symbol} ${parsed.transactionType} ` +
            `conviction ${analysis.conviction} → ${-analysis.conviction} (direction=positive)`,
        );
        analysis.conviction = -analysis.conviction;
      }

      // Zapisz wynik do bazy — szukaj filingu Form 4 po bazowym accession number
      // (trade ma accessionNumber = `${accession}_${idx}`, filing ma samo `${accession}`)
      if (trade.accessionNumber) {
        const baseAccession = trade.accessionNumber.replace(/_\d+$/, '');
        const filing = await this.filingRepo.findOne({
          where: { accessionNumber: baseAccession },
        });
        if (!filing) {
          this.logger.warn(`Form4: filing not found for accession ${baseAccession} — GPT analysis not persisted`);
        } else if (!filing.gptAnalysis) {
          filing.gptAnalysis = analysis;
          filing.priceImpactDirection = analysis.price_impact.direction;
          await this.filingRepo.save(filing);
        }
      }

      const isCsuite = isCsuiteRole(parsed.insiderRole);
      const isBuy = parsed.transactionType === 'BUY';

      // BUY conviction boosty — backtest-backed (Sprint 15 + V4 calibration):
      // C-suite BUY:  d=0.83 (V4) — primary boost ×1.3
      // Director BUY: d=0.59 (V4) — secondary boost ×1.15 (added Sprint 17)
      // Healthcare BUY: d=0.58 — sector boost ×1.2 (kumulatywne z rolą)
      // Priorytet: C-suite > Director (albo/albo, nie stack w co-filing bo Dir już objęty przez hasCsuite check).
      if (isBuy) {
        if (isCsuite) {
          analysis.conviction *= 1.3;
          this.logger.debug(`Form4 BUY boost: ${payload.symbol} C-suite ×1.3 → conviction=${analysis.conviction.toFixed(2)}`);
        } else if (isDirector) {
          analysis.conviction *= 1.15;
          this.logger.debug(`Form4 BUY boost: ${payload.symbol} Director ×1.15 → conviction=${analysis.conviction.toFixed(2)}`);
        }
        // Sector boost ×1.2: healthcare (V4 d=0.58) + biotech_apls (APLS Faza 3 —
        // biotech to podklasa healthcare, backtest Faza 2 replikuje edge) +
        // healthcare_discovery (Pakiet 2 — SIC healthcare/biotech z definicji).
        // Semi bez boostu.
        if (ticker?.sector === 'healthcare' || isAplsTicker || isDiscoveryTicker) {
          analysis.conviction *= 1.2;
          this.logger.debug(`Form4 BUY boost: ${payload.symbol} ${ticker?.sector} ×1.2 → conviction=${analysis.conviction.toFixed(2)}`);
        }
        // APLS strict tier ×1.1 (URGN/ARDX/MNKD/CRSP): Faza 2 strict 7d d=+0.52 p=0.038 ✓,
        // stretch bez samodzielnej istotności (N=5) — lekka preferencja strict.
        if (isAplsTicker && APLS_STRICT_TIER.includes(payload.symbol)) {
          analysis.conviction *= 1.1;
          this.logger.debug(`Form4 BUY boost: ${payload.symbol} APLS strict tier ×1.1 → conviction=${analysis.conviction.toFixed(2)}`);
        }
      }

      // Oblicz priorytet alertu
      let priority = scoreToAlertPriority(analysis, 'Form4');

      // C-suite boost: podnieś priorytet jeśli discretionary C-suite
      if (isCsuite && priority === 'MEDIUM') priority = 'HIGH';
      if (isCsuite && !priority) priority = 'HIGH';

      // Pakiet 1 fix #1 (09.06.2026): floor MEDIUM dla Director BUY >= $100K —
      // GPT nie wetuje backtest-backed reguły (PODD Weatherman case, zob. komentarz
      // przy BUY_PRIORITY_FLOOR_MIN_VALUE). Plany 10b5-1 odpadły w kroku 2 decision
      // tree, więc wszystko tutaj jest discretionary. C-suite BUY ma już mocniejszy
      // floor (HIGH) dwie linie wyżej — ta gałąź domyka lukę dla pure Director.
      if (
        isBuy &&
        !priority &&
        isDirector &&
        parsed.totalValue >= BUY_PRIORITY_FLOOR_MIN_VALUE
      ) {
        priority = 'MEDIUM';
        this.logger.log(
          `Form4 BUY priority floor: ${payload.symbol} Director BUY ` +
            `$${parsed.totalValue.toLocaleString()} — GPT dał null ` +
            `(magnitude=${analysis.price_impact.magnitude}, confidence=${analysis.price_impact.confidence}), ` +
            `floor → MEDIUM (backtest-backed, GPT nie wetuje)`,
        );
      }

      if (!priority) {
        this.logger.debug(`Form4 GPT: ${payload.symbol} — brak alertu (low priority, non-C-suite)`);
        return { action: 'SKIP_LOW_PRIORITY', symbol: payload.symbol, traceId: payload.traceId };
      }

      // Sprawdź regułę — BUY ma osobną regułę (Sprint 15, backtest-backed)
      const ruleName = isBuy ? 'Form 4 Insider BUY' : mapToRuleName(analysis, 'Form4');
      const rule = await this.ruleRepo.findOne({
        where: { name: ruleName, isActive: true },
      });
      if (!rule) return { action: 'SKIP_NO_RULE', symbol: payload.symbol, traceId: payload.traceId };

      const isThrottled = await this.checkThrottled(
        rule.name, payload.symbol, rule.throttleMinutes, analysis.catalyst_type,
      );
      if (isThrottled) return { action: 'THROTTLED', symbol: payload.symbol, traceId: payload.traceId };

      // Pakiet 1 fix #5: snapshot PRZED budową wiadomości — cena wejścia trafia
      // do linii "📌 Akcja" w Telegramie (wcześniej snapshot był po dispatch,
      // priceAtAlert istniał tylko w DB). Reużyty przy alertRepo.save niżej.
      const snapshot = await captureAlertSnapshot(this.finnhub, payload.symbol);

      // 01.12.2026: zakup w ofercie (przypis Form 4) — nie sygnał insiderski → DB only.
      const isOffering = isBuy && parsed.isOfferingPurchase === true;
      const deliverableBuy =
        isBuy && rule.name === 'Form 4 Insider BUY' && ticker?.observationOnly !== true && !isOffering;

      // Wyślij alert Telegram
      const message = this.formatter.formatForm4GptAlert({
        symbol: payload.symbol,
        companyName,
        insiderName: parsed.insiderName,
        insiderRole: parsed.insiderRole,
        transactionType: parsed.transactionType,
        totalValue: parsed.totalValue,
        shares: parsed.shares,
        is10b51Plan: parsed.is10b51Plan,
        sharesOwnedAfter: parsed.sharesOwnedAfter,
        analysis,
        priority,
        entryPrice: snapshot.priceAtAlert,
        pricePerShare: parsed.pricePerShare,
        holderCount: parsed.holderCount,
        isOfferingPurchase: isOffering,
        // Reguły gry real (doc/REGULY-GRY-REAL-2026-07-02.md): znacznik 🎯 wyłącznie
        // dla BUY, które faktycznie pójdzie na Telegram — observation zostaje bez tagu.
        // 01.12.2026: nigdy dla funduszy (klasa decyzyjna werdyktu = „Form 4 BUY bez FUND")
        // ani zakupów w ofercie; przy stopie gry (REAL_GAME_STOPPED) formatter zamienia 🎯 na ⏸.
        qualifiesRealRules: deliverableBuy && !isFundFiler(parsed.insiderName),
        realGameStopped: deliverableBuy && isRealGameStopped(),
      });

      // TASK-01: centralized dispatch via AlertDispatcherService.
      // isObservationTicker: Sprint 17 semi supply chain.
      // isSellNoEdge: Sprint 17 V4 backtest — wszystkie discretionary SELL zero edge (H2 d≈0).
      //   Produkcja 17.04: 3 C-suite SELL Telegram (GILD×2, DXCM) — noise eliminated.
      //   BUY zostaje: V4 C-suite BUY 7d d=+0.82 ✓✓✓, BUY >$500K d=+0.83 ✓✓✓.
      const dispatchResult = this.dispatcher
        ? await this.dispatcher.dispatch({
            ticker: payload.symbol,
            ruleName: rule.name,
            traceId: payload.traceId,
            parentTraceId: payload.parentTraceId,
            message,
            // S19-FIX-03: semi observation tickers skipowane wcześniej w tickerRepo gate
            // (return SKIP_OBSERVATION_TICKER). APLS Faza 3 (09.06.2026): biotech_apls
            // przechodzi przez GPT, więc flaga tu jest aktywna — AlertDispatcher route'uje
            // DB-only z nonDeliveryReason='observation' (priority order: observation first).
            isObservationTicker: ticker?.observationOnly === true,
            isOfferingParticipation: isOffering,
            isSellNoEdge: !isBuy,
          })
        : buildDispatcherUnavailableFallback({ ticker: payload.symbol, ruleName: rule.name, traceId: payload.traceId });

      const delivered = dispatchResult.delivered;
      const nonDeliveryReason = dispatchResult.suppressedBy;

      // Sprint 11 + FOLLOWUP-XBI: snapshot (ticker + XBI/IBB) pobrany wyżej,
      // PRZED budową wiadomości (Pakiet 1 fix #5) — tu tylko reużycie do save.
      try {
        await this.alertRepo.save(
          this.alertRepo.create({
            symbol: payload.symbol,
            ruleName: rule.name,
            priority,
            channel: 'TELEGRAM',
            message,
            delivered,
            nonDeliveryReason,
            catalystType: analysis.catalyst_type,
            alertDirection: analysis.price_impact.direction === 'neutral'
              ? (analysis.conviction >= 0 ? 'positive' : 'negative')
              : analysis.price_impact.direction,
            priceAtAlert: snapshot.priceAtAlert,
            xbiAtAlert: snapshot.xbiAtAlert,
            ibbAtAlert: snapshot.ibbAtAlert,
            xlvAtAlert: snapshot.xlvAtAlert,
          }),
        );
      } catch (err) {
        this.logger.error(`Failed to save Form4 alert for ${payload.symbol}: ${errMsg(err)}`);
      }

      this.logger.log(
        `Form4 GPT alert: ${payload.symbol} ${parsed.insiderName}` +
          (isAggregate ? ` [×${payload.aggregateCount ?? 0} fills]` : '') +
          ` — ${analysis.price_impact.direction}/${analysis.price_impact.magnitude} ` +
          `conviction=${analysis.conviction.toFixed(2)}`,
      );

      // S19-FIX-07 (02.05.2026): Form4 SELL z zero-edge gate'em (Sprint 17 V4 H2 d≈0)
      // NIE zasila Redis Sorted Set. Backdoor wykryty 29.04+01.05: GILD CRITICAL Form4
      // dispatched DB-only z `sell_no_edge` ale signal trafiał do correlation, zasilał
      // INSIDER_PLUS_OPTIONS klaster i triggerował Correlated HIGH negative na Telegram.
      // V5 backtest dowiódł zero edge dla SELL → signal nie powinien wpływać na pattern
      // detection. BUY (delivered=true) zostaje w Redis bez zmian.
      const isSellNoEdgeSuppressed =
        dispatchResult.suppressedBy === 'sell_no_edge' ||
        dispatchResult.suppressedBy === 'csuite_sell_no_edge';

      // APLS Faza 3 (09.06.2026): observation alert (biotech_apls) NIE zasila Redis —
      // analog S19-FIX-03b (options-flow). Backtest/forward baseline correlation
      // pozostaje czysty dopóki Faza 4 nie potwierdzi edge'u.
      // Zakup w ofercie (01.12.2026) też nie zasila korelacji — to nie sygnał insiderski.
      const isObservationSuppressed =
        dispatchResult.suppressedBy === 'observation' ||
        dispatchResult.suppressedBy === 'offering_participation';

      // Rejestruj sygnał w CorrelationService
      // Normalizacja conviction z [-2.0, +2.0] (GPT) → [-1.0, +1.0] (CorrelationService)
      // Pakiet 2: discovery skip kluczowany na SEKTORZE, nie na suppressedBy —
      // plan §2.P2 "bez nóg korelacji dla odkrytych tickerów (standalone Form4-BUY)"
      // ma obowiązywać także PO ewentualnej promocji do delivery (observationOnly=false),
      // inaczej promocja cicho przywróciłaby INSIDER_PLUS_8K dla discovery.
      // Rdzeń+ (19.10.2026): large-capy promowane przez zmianę sector→'healthcare' ten guard
      // ŚWIADOMIE omijają — mają pełną regułę rdzenia włącznie z korelacją (KALENDARZ 2027-02-01).
      if (this.correlation && !isSellNoEdgeSuppressed && !isObservationSuppressed && !isDiscoveryTicker) {
        try {
          const normalizedConviction = Math.max(-1.0, Math.min(1.0, analysis.conviction / 2.0));
          const signal: StoredSignal = {
            id: `form4-gpt-${payload.symbol}-${Date.now()}`,
            ticker: payload.symbol,
            source_category: 'form4',
            conviction: normalizedConviction,
            direction: analysis.conviction >= 0 ? 'positive' : 'negative',
            catalyst_type: analysis.catalyst_type,
            timestamp: Date.now(),
            // Pakiet 1 fix #5: kto/ile — renderowane w Telegram Correlated
            label: `${parsed.insiderName} (${parsed.insiderRole ?? '?'}) ${parsed.transactionType} ` +
              `$${Math.round(parsed.totalValue).toLocaleString('en-US')}`,
          };
          await this.correlation.storeSignal(signal);
          this.correlation.schedulePatternCheck(payload.symbol);
        } catch (err) {
          this.logger.warn(`Correlation storeSignal error: ${errMsg(err)}`);
        }
      } else if (this.correlation && isSellNoEdgeSuppressed) {
        this.logger.debug(
          `Form4 ${payload.symbol} ${dispatchResult.suppressedBy ?? '-'}: pomijam correlation.storeSignal ` +
            `(V5 backtest zero edge dla SELL — nie zasilamy Redis żeby uniknąć INSIDER_PLUS_OPTIONS backdoor)`,
        );
      } else if (this.correlation && isObservationSuppressed) {
        this.logger.debug(
          `Form4 ${payload.symbol} observation: pomijam correlation.storeSignal ` +
            `(APLS Faza 3 — czysty correlation baseline do decyzji Faza 4)`,
        );
      }

      return { action: dispatchResult.action, symbol: payload.symbol, traceId: payload.traceId };
    } catch (err) {
      this.logger.error(`Form4 Pipeline error ${payload.symbol}: ${errMsg(err)}`);
      return { action: 'ERROR', symbol: payload.symbol, traceId: payload.traceId };
    }
  }

  private async checkThrottled(
    ruleName: string,
    symbol: string,
    throttleMinutes: number,
    catalystType?: string,
  ): Promise<boolean> {
    const cutoff = new Date(Date.now() - Math.max(throttleMinutes, 1) * 60_000);
    const where: FindOptionsWhere<Alert> = { ruleName, symbol, sentAt: MoreThan(cutoff) };
    // Dawne `if (catalystType)` — pusty string też NIE zawęża zapytania (identyczna semantyka).
    if (catalystType !== undefined && catalystType !== '') where.catalystType = catalystType;
    return !!(await this.alertRepo.findOne({ where }));
  }
}
