import { Injectable, Logger } from '@nestjs/common';
import { Logged } from '../common/decorators/logged.decorator';
import { AlertDeliveryGate } from './alert-delivery-gate.service';
import { TelegramService } from './telegram/telegram.service';

/**
 * Kontekst dispatch'u alertu — caller ustala flagi suppression na podstawie
 * pipeline-specific logiki (ticker observation, sell_no_edge, cluster_sell etc.).
 *
 * Priorytet suppression (najbardziej-specific wygrywa):
 *   1. isObservationTicker   — semi supply chain / healthcare observation mode
 *   2. isGptMissingData      — S19-FIX-01: GPT zadeklarował brak danych w key_facts (HUM 29.04 case)
 *   3. isConsensusGap        — S19-FIX-12: raport vs analyst consensus mismatch (PODD 06.05 case)
 *   4. isBullish8kGate       — Pakiet 1 fix #2 (09.06.2026): bullish 8-K poza udokumentowanym
 *                              beatem 2.02-R4 → observation (delivered bullish 0/4, śr. −4.4% 3d)
 *   4b. isMaterialEventObs   — Werdykt 01.09.2026: '8-K Material Event GPT' 1/7 hit forward (BEAR 0/3,
 *                              BULL 1/4) → observation oba kierunki do N>=10 (doc/WERDYKT-EDGE-2026-09-01.md)
 *   5. isDirectionConflict   — S19-FIX-05: Correlated pattern z konfliktem kierunków Form4 vs Options/8-K (UNH 29-30.04 case)
 *   6. isSellNoEdge          — Sprint 17 Form4 SELL (V4 backtest: zero edge)
 *   7. isCsuiteSellObservation — Sprint 16b Form4 C-suite SELL
 *   8. isClusterSellObservation — Sprint 15 Correlation INSIDER_CLUSTER SELL
 *   9. isSilent              — silent rule (reserved, po cleanup SILENT_RULES brak)
 *  10. dailyLimitHit         — AlertDeliveryGate shared limit (chyba że bypassDailyLimit)
 */
export interface DispatchParams {
  ticker: string;
  ruleName: string;
  traceId?: string;
  parentTraceId?: string;
  message: string;

  /** Form 4 BUY kupiony w ofercie (przypis filingu) — nie zakup z rynku → DB only, bez pinga. */
  isOfferingParticipation?: boolean;
  isObservationTicker?: boolean;
  isGptMissingData?: boolean;
  isConsensusGap?: boolean;
  consensusGapReason?: string;
  /** Pakiet 1 fix #2: bullish 8-K gate. bullish8kReason rozróżnia narrative
   *  ('bullish_8k_no_edge') od braku danych konsensusu ('bullish_no_consensus_data'). */
  isBullish8kGate?: boolean;
  bullish8kReason?: string;
  /** Werdykt 01.09.2026: miękkie 8-K ('8-K Material Event GPT') → observation, oba kierunki. */
  isMaterialEventObs?: boolean;
  isDirectionConflict?: boolean;
  isSellNoEdge?: boolean;
  isCsuiteSellObservation?: boolean;
  isClusterSellObservation?: boolean;
  isSilent?: boolean;
  bypassDailyLimit?: boolean;
}

/**
 * Wynik dispatch'u — struktura dopasowana do @Logged extractLogMeta,
 * `action` mapuje się na `decision_reason` w system_logs.
 */
export interface DispatchResult {
  action: string;
  ticker: string;
  ruleName: string;
  traceId?: string;
  channel: 'telegram' | 'db_only';
  delivered: boolean;
  suppressedBy: string | null;
}

/**
 * FOLLOW-1 (23.04.2026): fallback result gdy AlertDispatcherService nie jest
 * wired (DI @Optional() w Form4/Form8k/Correlation/OptionsFlow pipelines).
 * W produkcji AlertsModule eksportuje serwis, więc ścieżka jest defensive-only —
 * @Optional() pokrywa edge case'y testów + ewentualne future refactory rozłączające
 * moduły. Helper zastępuje 5 duplikowanych literałów ternary-fallback.
 *
 * traceId jest opcjonalny celowo: 2/5 pipeline'ów (Form4, Form8k main path) mają
 * `payload.traceId` w scope, 3/5 (Form8k bankruptcy, Correlation, OptionsFlow)
 * nie — handlery dostają tylko `symbol`/`ticker`. Brak traceId w fallback jest
 * consistent z brakiem w happy-path `dispatcher.dispatch(...)` calls.
 */
export function buildDispatcherUnavailableFallback(args: {
  ticker: string;
  ruleName: string;
  traceId?: string;
}): DispatchResult {
  return {
    action: 'ALERT_DB_ONLY_DISPATCHER_UNAVAILABLE',
    ticker: args.ticker,
    ruleName: args.ruleName,
    traceId: args.traceId,
    channel: 'db_only',
    delivered: false,
    suppressedBy: 'dispatcher_unavailable',
  };
}

/**
 * Centralny punkt dispatch'u alertów. Zastępuje rozproszoną logikę suppression
 * w pipeline'ach (Form4, Form8k, Correlation, OptionsFlow, AlertEvaluator).
 *
 * Zalety:
 *   - Jedno miejsce decyzji channel=telegram|db_only
 *   - @Logged('alerts') łapie KAŻDY dispatch → system_logs ma complete audit trail
 *   - Unified `suppressedBy` values: observation, sell_no_edge, csuite_sell_no_edge,
 *     cluster_sell_no_edge, silent_rule, daily_limit, telegram_failed
 *
 * TASK-01 (22.04.2026): Audyt logów ujawnił brak obserwowalności finalnej decyzji
 * dispatch. system_logs pokazywały STORED / PATTERNS_DETECTED / THROTTLED ale nie
 * "czy alert poszedł na Telegram". Ten serwis zamyka gap.
 */
@Injectable()
export class AlertDispatcherService {
  private readonly logger = new Logger(AlertDispatcherService.name);

  constructor(
    private readonly telegram: TelegramService,
    private readonly deliveryGate: AlertDeliveryGate,
  ) {}

  @Logged('alerts')
  async dispatch(params: DispatchParams): Promise<DispatchResult> {
    const { ticker, ruleName, traceId, message, bypassDailyLimit } = params;

    let suppressedBy: string | null = null;

    if (params.isOfferingParticipation === true) {
      // 01.12.2026 (KYMR/Baker Bros.): udział w ofercie to nie sygnał insiderski. Przed 'observation',
      // żeby powód był precyzyjny także dla tickerów discovery/APLS (i bez pinga „Obserwacja").
      suppressedBy = 'offering_participation';
    } else if (params.isObservationTicker) {
      suppressedBy = 'observation';
    } else if (params.isGptMissingData) {
      suppressedBy = 'gpt_missing_data';
    } else if (params.isConsensusGap) {
      // S19-FIX-12: PODD-class — raport vs analyst consensus mismatch.
      // consensusGapReason daje dokładny sub-reason (consensus_miss /
      // consensus_in_line / consensus_mixed) — używamy go jako suppressedBy
      // żeby raport tygodniowy pokazywał breakdown granularnie.
      suppressedBy = params.consensusGapReason || 'consensus_gap';
    } else if (params.isBullish8kGate) {
      // Pakiet 1 fix #2: bullish 8-K bez udokumentowanego beatu → DB only.
      // Sub-reason rozróżnia narrative od braku danych (forward analysis).
      suppressedBy = params.bullish8kReason || 'bullish_8k_no_edge';
    } else if (params.isMaterialEventObs) {
      // Werdykt 01.09.2026: GPT na miękkich 8-K bez edge (1/7) → DB only, bez pinga
      // (ping dotyczy tylko 'observation' = kohorty discovery/APLS).
      suppressedBy = 'material_event_obs';
    } else if (params.isDirectionConflict) {
      suppressedBy = 'direction_conflict';
    } else if (params.isSellNoEdge) {
      suppressedBy = 'sell_no_edge';
    } else if (params.isCsuiteSellObservation) {
      suppressedBy = 'csuite_sell_no_edge';
    } else if (params.isClusterSellObservation) {
      suppressedBy = 'cluster_sell_no_edge';
    } else if (params.isSilent) {
      suppressedBy = 'silent_rule';
    } else if (!bypassDailyLimit) {
      const gateCheck = await this.deliveryGate.canDeliverToTelegram(ticker);
      if (!gateCheck.allowed) {
        suppressedBy = 'daily_limit';
      }
    }

    let delivered: boolean;
    let action: string;
    let channel: 'telegram' | 'db_only';

    if (suppressedBy) {
      delivered = false;
      channel = 'db_only';
      action = `ALERT_DB_ONLY_${suppressedBy.toUpperCase()}`;

      // 10.06.2026 (prośba Przemka „wysyłaj mi to na Telegrama"): observation
      // events dostają KRÓTKI ping informacyjny — pełny alert zostaje DB-only
      // (semantyka observation mode nietknięta: delivered=false, brak treści
      // sygnału). Wolumen bezpieczny: 'observation' osiągają dziś tylko Form4
      // APLS/discovery (semi skipowane przed GPT od S19-FIX-03) = kilka/tydzień.
      // Failure pinga nie wpływa na wynik dispatch.
      if (suppressedBy === 'observation') {
        const esc = (t: string) => t.replace(/([_*\[\]()~`>#+\-=|{}.!\\])/g, '\\$1');
        try {
          await this.telegram.sendMarkdown(
            `🔭 *Obserwacja* — \\$${esc(ticker)} ${esc(ruleName)}\n` +
              `_Zapisany do DB \\(okno obserwacyjne\\) — to NIE jest sygnał do handlu\\._`,
          );
        } catch (err) {
          this.logger.warn(`Observation ping Telegram failed dla ${ticker}: ${(err as Error).message}`);
        }
      }
    } else {
      delivered = await this.telegram.sendMarkdown(message);
      if (delivered) {
        channel = 'telegram';
        action = 'ALERT_SENT_TELEGRAM';
      } else {
        channel = 'db_only';
        action = 'ALERT_TELEGRAM_FAILED';
        suppressedBy = 'telegram_failed';
        this.logger.error(
          `TELEGRAM FAILED: ${ruleName} dla ${ticker} not delivered — saved to DB`,
        );
      }
    }

    return { action, ticker, ruleName, traceId, channel, delivered, suppressedBy };
  }
}
