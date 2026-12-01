import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, MoreThan } from 'typeorm';
import { PdufaBioService } from '../collectors/pdufa-bio/pdufa-bio.service';
import { errMsg } from '../common/utils/error-message.util';
import { Alert, InsiderTrade } from '../entities';
import { SystemLogService } from '../system-log/system-log.service';
import {
  AlertsByRuleRow,
  ObservationAlertRow,
  ReasonBreakdownRow,
  TradesByTypeRow,
} from './summary-scheduler-rows.types';
import { TelegramFormatterService } from './telegram/telegram-formatter.service';
import { TelegramService } from './telegram/telegram.service';

/**
 * Raport tygodniowy systemu na Telegram — niedziela 18:00 czasu polskiego.
 * Agreguje 7 dni: alerty, insider trades, nowe obserwacje, kalendarz walidacji, PDUFA.
 * Do 14.11.2026 był to „raport 8h" (co 8 godzin + przy każdym starcie aplikacji) —
 * przy 0–1 alertach na okno działał jak healthcheck 3× dziennie; decyzja usera:
 * wyłączyć i zostawić podsumowanie tygodnia. Stan zdrowia pilnuje Uptime Kuma.
 */

/**
 * Kalendarz walidacji (10.06.2026, prośba Przemka o przypomnienia) — daty
 * decyzyjne z planu doc/PLAN-EDGE-IMPROVEMENTS-2026-06-09.md. Raport tygodniowy
 * pokazuje zdarzenie od 14 dni PRZED terminem do 7 dni PO (z flagą ZALEGŁY) —
 * przy wysyłce raz w tygodniu to co najmniej 2 przypomnienia przed i 1 po.
 * Szczegóły kryteriów per data: doc/KALENDARZ-WALIDACJI-2026.md.
 * Po wykonaniu przeglądu — usuń wpis z tej tablicy.
 */
export const VALIDATION_CALENDAR: readonly { date: string; label: string }[] = [
  // 2026-07-09 APLS Faza 4: WYKONANY 10.07 — insufficient data (0 BUY od seedu),
  // okno przedłużone do werdyktu 01.09; doc/APLS-FAZA-4-REVIEW-2026-07-10.md.
  // 2026-07-25 discovery obs: WYKONANY 27.07 — bez promocji (alpha 0/5), obs do 01.09;
  // doc/DISCOVERY-OBS-REVIEW-2026-07-27.md.
  // 2026-08-25 FIX-16 review: WYKONANY 25.08 — insufficient N (1/6 would_uncap, HIMS),
  // cap zostaje, shadow przedłużony; doc/FIX-16-SHADOW-REVIEW-2026-08-25.md.
  // 2026-09-01 werdykt #1: WYKONANY 01.09 — edge NIE wykazany (insufficient N; klasa BUY hit 81%,
  // alpha nierozstrzygnięta, REAL 0%); C-suite BUY hipoteza wiodąca; doc/WERDYKT-EDGE-2026-09-01.md.
  // 2026-09-07 bullish-8K revisit: WYKONANY 07.09 — hit 50% ≤55%, bramka bez zawężenia;
  // doc/BULLISH-8K-GATE-REVIEW-2026-09-07.md. Przegląd #2 połączony z 15.11.
  // 2026-11-01 werdykt #2: WYKONANY 01.11 — BEZ EDGE (Form 4 BUY bez FUND N=29, hit 62%, med REAL −1.37%) →
  // stop gry real (REGUŁY §5); discovery #2 bez promocji; doc/WERDYKT-EDGE-2026-11-01.md.
  // 2026-11-15 FIX-16 shadow #2 + bullish-8K #2: WYKONANY 25.11 — FIX-16 insufficient N (2/9 would_uncap, oba HIMS),
  // bullish-8K N=30 hit 43% ≤55% → bez zawężenia; sub-hip. no_consensus ZAMKNIĘTA (med α −0.6);
  // doc/FIX-16-BULLISH-8K-REVIEW-2026-11-25.md. Przegląd #3: 15.03.2027 (po Q4).
  // 01.12.2026 8-K Material Event GPT przy N=10: WYKONANY — obserwacja zostaje (bycze 3/6, niedźwiedzie 4/4 przy N=4);
  // doc/ME8K-REVIEW-2026-12-01.md. Strona niedźwiedzia: licznik ME8KB, punkt kontrolny N≥10 albo 15.03.2027.
  // 19.10.2026 rdzeń+ (large-cap ≥$10B delivery) + 01.11.2026 werdykt #3: pre-rejestracja w KALENDARZ-WALIDACJI.
  { date: '2027-02-01', label: 'Werdykt #3 core+rdzeń+ (N≥10 fwd, hit≥60%, med+śr REAL>0, wchodzalne≥50%; N<5 → sunset) + rdzeń+ review' },
  // 08.11.2026 HORYZONT forward (doc/TECZKA-HORYZONT-FORWARD-2026-11-08.md): kwartalny przebieg ŚLEPY offline
  // (tylko liczności; spojrzenie 1 przy N≥20 z pełnym 63 sesji). Kolejne kwartały dopisywać po każdym przebiegu.
  { date: '2027-02-01', label: 'HORYZONT forward — przebieg ślepy #1 (horizon_forward.py status; tylko N, bez zwrotów)' },
  { date: '2027-03-15', label: 'FIX-16 shadow #3 + bullish-8K #3 (po Q4; N≥3 would_uncap; wyjątek ma N≥3; beaty >+100% N≥3) + ME8K niedźwiedzie (licznik ME8KB)' },
  { date: '2027-05-01', label: 'HORYZONT forward — przebieg ślepy #2 (horizon_forward.py status)' },
];

/** Okno kalendarza w raporcie tygodniowym: 14 dni przed terminem, 7 dni po. */
export const WEEKLY_CALENDAR_AHEAD_DAYS = 14;
export const WEEKLY_CALENDAR_OVERDUE_DAYS = 7;

/**
 * Zdarzenia do pokazania w raporcie: due za <=aheadDays LUB zaległe <=overdueDays
 * (domyślnie 7 / 3 — okno dawnego raportu 8h; raport tygodniowy podaje 14 / 7).
 * Pure function — testowalna bez NestJS.
 */
export function upcomingValidationEvents(
  now: Date,
  calendar: readonly { date: string; label: string }[] = VALIDATION_CALENDAR,
  aheadDays = 7,
  overdueDays = 3,
): { date: string; label: string; daysLeft: number }[] {
  const DAY = 24 * 3600_000;
  const today = new Date(now.toISOString().split('T')[0] + 'T00:00:00Z').getTime();
  return calendar
    .map((e) => ({
      ...e,
      daysLeft: Math.round((new Date(e.date + 'T00:00:00Z').getTime() - today) / DAY),
    }))
    .filter((e) => e.daysLeft <= aheadDays && e.daysLeft >= -overdueDays)
    .sort((a, b) => a.daysLeft - b.daysLeft);
}

@Injectable()
export class SummarySchedulerService implements OnModuleInit {
  private readonly logger = new Logger(SummarySchedulerService.name);

  /** Okno raportu: 7 dni */
  private readonly WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

  constructor(
    @InjectRepository(Alert)
    private readonly alertRepo: Repository<Alert>,
    @InjectRepository(InsiderTrade)
    private readonly tradeRepo: Repository<InsiderTrade>,
    private readonly telegram: TelegramService,
    private readonly formatter: TelegramFormatterService,
    private readonly pdufaBio: PdufaBioService,
  ) {}

  onModuleInit(): void {
    if (!this.telegram.isConfigured()) {
      this.logger.warn('Telegram nie skonfigurowany — raport tygodniowy wyłączony');
      return;
    }
    // Celowo BEZ wysyłki przy starcie: restart/rebuild aplikacji nie generuje wiadomości.
    this.logger.log('Raport tygodniowy na Telegram: niedziela 18:00 PL (bez raportu przy starcie)');
  }

  /** Niedziela 18:00 czasu polskiego — tydzień giełdowy zamknięty, przed poniedziałkową sesją. */
  @Cron('0 18 * * 0', { timeZone: 'Europe/Warsaw' })
  async weeklyReport(): Promise<void> {
    if (!this.telegram.isConfigured()) return;
    await this.sendSummary();
  }

  /**
   * Zbiera dane z ostatnich 7 dni i wysyła podsumowanie na Telegram.
   */
  async sendSummary(): Promise<void> {
    try {
      const since = new Date(Date.now() - this.WINDOW_MS);

      // Alerty per typ (kształty wierszy: summary-scheduler-rows.types.ts —
      // COUNT/SUM przychodzą z pg jako STRING, stąd parseInt poniżej)
      const alerts = await this.alertRepo
        .createQueryBuilder('a')
        .select('a.ruleName', 'rule')
        .addSelect('COUNT(*)', 'count')
        .addSelect('SUM(CASE WHEN a.delivered = true THEN 1 ELSE 0 END)', 'delivered')
        .where('a.sentAt > :since', { since })
        .groupBy('a.ruleName')
        .getRawMany<AlertsByRuleRow>();

      const totalAlerts = alerts.reduce((sum, r) => sum + parseInt(r.count, 10), 0);
      const totalDelivered = alerts.reduce((sum, r) => sum + parseInt(r.delivered ?? '0', 10), 0);

      // Breakdown suppressed — grupuj nonDeliveryReason (TASK-07, 23.04.2026).
      // Raport pokazywał "Łącznie: 2 (dostarczono: 0)" bez kontekstu, wyglądało
      // jak alarm. Po audycie: suppressed to observation (semi) / sell_no_edge /
      // csuite_sell_no_edge — poprawne zachowanie, nie bug. Breakdown daje wgląd.
      const reasons = await this.alertRepo
        .createQueryBuilder('a')
        .select('a.nonDeliveryReason', 'reason')
        .addSelect('COUNT(*)', 'count')
        .where('a.sentAt > :since', { since })
        .andWhere('a.delivered = false')
        .andWhere('a.nonDeliveryReason IS NOT NULL')
        .groupBy('a.nonDeliveryReason')
        .getRawMany<ReasonBreakdownRow>();

      // Insider trades BUY/SELL — celowo BEZ filtra is10b51Plan (raport pokazuje cały
      // wolumen; od fixu aff10b5One 09.06.2026 plany są realnie flagowane w DB)
      const trades = await this.tradeRepo
        .createQueryBuilder('t')
        .select('t.transactionType', 'type')
        .addSelect('COUNT(*)', 'count')
        .addSelect('SUM(t.totalValue)', 'totalValue')
        .where('t.collectedAt > :since', { since })
        .andWhere('t.transactionType IN (:...types)', { types: ['BUY', 'SELL'] })
        .groupBy('t.transactionType')
        .getRawMany<TradesByTypeRow>();

      // Nowe obserwacje (10.06.2026, prośba Przemka „daj znać jak coś wpadnie"):
      // konkretne alerty obserwacyjne z okna raportu (nie tylko licznik w breakdownie).
      // LEFT JOIN tickers → sektor (apls/discovery/semi) bez nowego DI.
      const obsAlerts = await this.alertRepo
        .createQueryBuilder('a')
        .leftJoin('tickers', 't', 't.symbol = a.symbol')
        .select('a.symbol', 'symbol')
        .addSelect('a.ruleName', 'rule')
        .addSelect('a.priority', 'priority')
        .addSelect('a.priceAtAlert', 'price')
        .addSelect('t.sector', 'sector')
        .where('a.sentAt > :since', { since })
        .andWhere("a.nonDeliveryReason = 'observation'")
        .orderBy('a.sentAt', 'DESC')
        .getRawMany<ObservationAlertRow>();

      // Nadchodzące katalizatory PDUFA (7 dni)
      let pdufaSection = '';
      try {
        const upcoming = await this.pdufaBio.getAllUpcoming(7);
        if (upcoming.length > 0) {
          pdufaSection = this.formatter.formatPdufaSummarySection(upcoming);
        }
      } catch {
        // Brak danych PDUFA nie blokuje raportu
      }

      const message = this.formatSummary(alerts, totalAlerts, totalDelivered, reasons, trades, obsAlerts) + pdufaSection;
      const sent = await this.telegram.sendMarkdown(message);

      if (sent) {
        this.logger.log(`Raport tygodniowy wysłany (${totalAlerts} alertów)`);
      } else {
        this.logger.error('TELEGRAM FAILED: raport tygodniowy nie wysłany');
        // Tier 1: porażka wysyłki musi trafić do system_logs — TelegramService
        // zwraca false zamiast rzucać, więc @Logged widzi sukces (02-05.07 raport 8h
        // padał 3 dni niewidocznie dla observability; błąd był tylko w konsoli).
        SystemLogService.getInstance()?.log({
          module: 'alerts',
          className: 'SummarySchedulerService',
          functionName: 'sendSummary',
          status: 'error',
          durationMs: 0,
          level: 'error',
          errorMessage: 'TELEGRAM FAILED: raport tygodniowy nie wysłany (sendMarkdown=false)',
          decisionReason: 'telegram_failed',
        });
      }
    } catch (error) {
      this.logger.error(`Błąd generowania raportu: ${errMsg(error)}`);
    }
  }

  /**
   * Mapuje `nonDeliveryReason` na polskie etykiety dla raportu tygodniowego.
   * Wartości pokrywają się z AlertDispatcherService.dispatch() suppression values
   * (observation, sell_no_edge, csuite_sell_no_edge, cluster_sell_no_edge,
   * silent_rule, daily_limit, telegram_failed, dispatcher_unavailable)
   * + legacy silent_hour. FOLLOW-1 (23.04.2026): dispatcher_unavailable dodany
   * jako defensive label — w produkcji AlertsModule eksportuje dispatcher, ale
   * gdyby future refactor rozłączył moduły, raport pokaże czytelną etykietę.
   */
  private static readonly REASON_LABELS: Record<string, string> = {
    observation: 'Obserwacja',
    sell_no_edge: 'SELL (zero edge)',
    csuite_sell_no_edge: 'C-suite SELL (zero edge)',
    cluster_sell_no_edge: 'Cluster SELL (zero edge)',
    silent_rule: 'Silent rule',
    silent_hour: 'Cicha godzina',
    daily_limit: 'Dzienny limit',
    telegram_failed: 'Telegram failed',
    dispatcher_unavailable: 'Dispatcher niedostępny',
    gpt_missing_data: 'GPT brak danych',
    direction_conflict: 'Konflikt kierunków',
    // S19-FIX-12: PODD-class consensus gap breakdown
    consensus_miss: 'Miss vs konsensus',
    consensus_in_line: 'Wynik in-line z konsensusem',
    consensus_mixed: 'Mieszany sygnał (single-metric beat)',
    consensus_gap: 'Niezgodność z konsensusem',
    // Pakiet 1 fix #2 (09.06.2026): bullish 8-K gate
    bullish_8k_no_edge: 'Byczy 8-K (zero edge)',
    bullish_no_consensus_data: 'Byczy 8-K (brak danych konsensusu)',
    // Werdykt 01.09.2026: miękkie 8-K (Material Event GPT) → observation
    material_event_obs: 'Miękkie 8-K (obs, werdykt 01.09)',
    // 01.12.2026: Form 4 BUY kupiony w ofercie (nie z rynku)
    offering_participation: 'Zakup w ofercie (nie z rynku)',
  };

  /**
   * Formatuje wiadomość podsumowania w MarkdownV2.
   */
  private formatSummary(
    alertsByRule: AlertsByRuleRow[],
    totalAlerts: number,
    totalDelivered: number,
    reasonBreakdown: ReasonBreakdownRow[],
    trades: TradesByTypeRow[],
    obsAlerts: ObservationAlertRow[] = [],
  ): string {
    const esc = (t: string) => t.replace(/([_*\[\]()~`>#+\-=|{}.!\\])/g, '\\$1');
    const now = new Date().toISOString().replace('T', ' ').substring(0, 16);
    const fmtValue = (v: number) => v >= 1_000_000
      ? `$${(v / 1_000_000).toFixed(1)}M`
      : `$${(v / 1_000).toFixed(0)}K`;

    const lines: string[] = [
      '📋 *StockPulse — Raport tygodniowy*',
      '',
    ];

    // Alerty
    lines.push(`🔔 *Alerty \\(ostatnie 7 dni\\):*`);
    if (totalAlerts === 0) {
      lines.push('  Brak alertów w tym okresie');
    } else {
      lines.push(`  Łącznie: ${esc(String(totalAlerts))} \\(dostarczono: ${esc(String(totalDelivered))}\\)`);
      for (const r of alertsByRule) {
        lines.push(`  • ${esc(r.rule)}: ${esc(r.count)}`);
      }

      // Breakdown powodów niedostarczenia — pokazuje czemu totalDelivered < totalAlerts.
      // Np. "Obserwacja: 11" = semi tickery observation mode, poprawne zachowanie.
      const suppressed = totalAlerts - totalDelivered;
      if (suppressed > 0 && reasonBreakdown.length > 0) {
        lines.push(`  _Niedostarczone \\(${esc(String(suppressed))}\\):_`);
        for (const r of reasonBreakdown) {
          const label = SummarySchedulerService.REASON_LABELS[r.reason] ?? r.reason;
          lines.push(`    ◦ ${esc(label)}: ${esc(r.count)}`);
        }
      }
    }

    // Insider trades
    lines.push('');
    lines.push('👤 *Insider Trades \\(zebrane\\):*');
    if (trades.length === 0) {
      lines.push('  Brak nowych BUY/SELL');
    } else {
      for (const t of trades) {
        // SUM(numeric) z pg to string albo NULL (nigdy '') — `??` równoważne dawnemu `||`.
        const val = parseFloat(t.totalValue ?? '0');
        lines.push(`  • ${esc(t.type)}: ${esc(t.count)} transakcji \\(${esc(fmtValue(val))}\\)`);
      }
    }

    // Nowe obserwacje — konkrety (ticker/reguła/sektor/cena), nie tylko licznik.
    // To jest sygnał „coś wpadło w okno obserwacyjne APLS/discovery" dla Przemka.
    if (obsAlerts.length > 0) {
      lines.push('');
      lines.push('🔭 *Nowe obserwacje:*');
      for (const o of obsAlerts.slice(0, 6)) {
        const price = o.price != null ? ` @ $${esc(Number(o.price).toFixed(2))}` : '';
        // MarkdownV2: w template literal musi być \\[ — pojedynczy \[ JS redukuje
        // do gołego '[', a Telegram odrzuca całą wiadomość (bug klasy 05.07.2026).
        const sector = o.sector ? ` \\[${esc(o.sector)}\\]` : '';
        lines.push(`  • ${esc(o.symbol)}${sector} ${esc(o.rule)} ${esc(o.priority)}${price}`);
      }
      if (obsAlerts.length > 6) {
        lines.push(`  … i ${esc(String(obsAlerts.length - 6))} więcej`);
      }
    }

    // Kalendarz walidacji — przypomnienia o nadchodzących przeglądach decyzyjnych
    const events = upcomingValidationEvents(
      new Date(),
      VALIDATION_CALENDAR,
      WEEKLY_CALENDAR_AHEAD_DAYS,
      WEEKLY_CALENDAR_OVERDUE_DAYS,
    );
    if (events.length > 0) {
      lines.push('');
      lines.push('📅 *Kalendarz walidacji:*');
      for (const e of events) {
        const when = e.daysLeft < 0
          ? `⚠️ ZALEGŁY ${esc(String(-e.daysLeft))}d`
          : e.daysLeft === 0
            ? '🔴 DZIŚ'
            : `za ${esc(String(e.daysLeft))}d`;
        lines.push(`  • ${esc(e.date)} \\(${when}\\): ${esc(e.label)}`);
      }
    }

    lines.push('');
    // 02.09.2026: czas polski zamiast UTC — spójnie z Signal Timeline i stopką alertów.
    const nowPl = new Intl.DateTimeFormat('pl-PL', {
      timeZone: 'Europe/Warsaw', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false,
    }).format(new Date());
    lines.push(`⏰ ${esc(nowPl)} PL`);

    return lines.join('\n');
  }
}
