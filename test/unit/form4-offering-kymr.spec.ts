import { readFileSync } from 'fs';
import { join } from 'path';
import { AlertDispatcherService } from '../../src/alerts/alert-dispatcher.service';
import { TelegramFormatterService } from '../../src/alerts/telegram/telegram-formatter.service';
import { parseForm4Xml, OFFERING_FOOTNOTE_RE } from '../../src/collectors/sec-edgar/form4-parser';
import { aggregateSharesOwnedAfter } from '../../src/collectors/sec-edgar/sec-edgar.service';
import { isFundFiler, isRealGameStopped } from '../../src/sec-filings/pipelines/form4.pipeline';
import { buildForm4Prompt, Form4PromptData } from '../../src/sec-filings/prompts/form4.prompt';

/**
 * Regresja KYMR 30.11.2026 (accession 0001193125-26-482201, Baker Bros. Advisors):
 * zakup 4 funduszy w gwarantowanej ofercie po cenie emisyjnej $150.37 przeszedł jako zakup z rynku
 * i poszedł na Telegram z 🎯 mimo stopu gry. Fixture = surowy XML z EDGAR.
 */
const xml = readFileSync(join(__dirname, '../fixtures/form4/KYMR-0001193125-26-482201.xml'), 'utf8');

describe('Form 4 — zakup w ofercie (regresja KYMR 30.11.2026)', () => {
  const txns = parseForm4Xml(xml);
  const buys = txns.filter((t) => t.transactionType === 'BUY');

  it('parser: 4 wiersze BUY po cenie emisyjnej, wszystkie oflagowane jako oferta', () => {
    expect(buys).toHaveLength(4);
    expect(buys.every((t) => t.pricePerShare === 150.37)).toBe(true);
    expect(buys.every((t) => t.isOfferingPurchase)).toBe(true);
  });

  it('parser: 4 różne linie własności (4 fundusze), nie fille jednej pozycji', () => {
    expect(new Set(buys.map((t) => t.ownershipKey)).size).toBe(4);
    expect(buys.every((t) => t.ownershipKey.startsWith('I:'))).toBe(true);
  });

  it('stan po transakcji = suma posiadaczy (12 813 656), nie pierwszy wiersz (863 586)', () => {
    expect(buys[0].sharesOwnedAfter).toBe(863_586);
    expect(aggregateSharesOwnedAfter(buys)).toBe(12_813_656);
  });

  it('aggregateSharesOwnedAfter: jeden posiadacz → ostatni fill; brak wartości → null', () => {
    expect(
      aggregateSharesOwnedAfter([
        { ownershipKey: 'D', sharesOwnedAfter: 100 },
        { ownershipKey: 'D', sharesOwnedAfter: 250 },
      ]),
    ).toBe(250);
    expect(aggregateSharesOwnedAfter([{ ownershipKey: 'D', sharesOwnedAfter: null }])).toBeNull();
    expect(
      aggregateSharesOwnedAfter([
        { ownershipKey: 'D', sharesOwnedAfter: 100 },
        { ownershipKey: 'I:By Trust|', sharesOwnedAfter: 40 },
        { ownershipKey: 'D', sharesOwnedAfter: 120 },
      ]),
    ).toBe(160);
  });

  it('wzorzec przypisów: łapie oferty, nie łapie zwykłych przypisów', () => {
    for (const s of [
      'purchased in an underwritten offering that closed on',
      'at a price to the public of $150.37',
      'acquired in a registered direct offering',
      'purchased in the Issuer\'s follow-on offering',
    ]) expect(OFFERING_FOOTNOTE_RE.test(s)).toBe(true);
    for (const s of [
      'The price reported is a weighted average price. Shares were purchased in multiple transactions.',
      'Shares held by a family trust of which the reporting person is trustee.',
      'Open market purchase.',
      // OSCR 09.04.2026 (CEO, zakup od spółki) — świadomie NIE jest ofertą publiczną
      'Represents shares of Class A common stock purchased from the issuer by the reporting person in a private placement transaction.',
    ]) expect(OFFERING_FOOTNOTE_RE.test(s)).toBe(false);
  });

  it('zakup z rynku bez przypisu o ofercie → flaga false, linia własności D', () => {
    const plain = `<?xml version="1.0"?><ownershipDocument>
      <reportingOwner><reportingOwnerId><rptOwnerName>Smith John</rptOwnerName></reportingOwnerId>
      <reportingOwnerRelationship><isOfficer>1</isOfficer><officerTitle>CEO</officerTitle></reportingOwnerRelationship></reportingOwner>
      <nonDerivativeTable><nonDerivativeTransaction>
        <transactionDate><value>2026-11-25</value></transactionDate>
        <transactionCoding><transactionCode>P</transactionCode></transactionCoding>
        <transactionAmounts><transactionShares><value>1000</value></transactionShares>
          <transactionPricePerShare><value>50</value><footnoteId id="F1"/></transactionPricePerShare></transactionAmounts>
        <postTransactionAmounts><sharesOwnedFollowingTransaction><value>5000</value></sharesOwnedFollowingTransaction></postTransactionAmounts>
        <ownershipNature><directOrIndirectOwnership><value>D</value></directOrIndirectOwnership></ownershipNature>
      </nonDerivativeTransaction></nonDerivativeTable>
      <footnotes><footnote id="F1">Weighted average price of multiple open market purchases.</footnote></footnotes>
    </ownershipDocument>`;
    const [t] = parseForm4Xml(plain);
    expect(t.isOfferingPurchase).toBe(false);
    expect(t.ownershipKey).toBe('D');
    expect(t.totalValue).toBe(50_000);
  });

  const promptBase: Form4PromptData = {
    insiderName: 'BAKER BROS. ADVISORS LP',
    insiderRole: 'Director, 10% Owner',
    transactionType: 'BUY',
    shares: 4_156_414,
    pricePerShare: 150.37,
    totalValue: 624_999_973.18,
    sharesOwnedAfter: 12_813_656,
    is10b51Plan: false,
    transactionDate: '2026-11-25T00:00:00.000Z',
    aggregateCount: 4,
  };

  it('prompt: wielu posiadaczy → bez narracji o fillach; oferta → adnotacja', () => {
    const p = buildForm4Prompt('KYMR', 'Kymera', { ...promptBase, holderCount: 4, isOfferingPurchase: true }, []);
    expect(p).toContain('4 rows for 4 separate holders');
    expect(p).not.toContain('Split-fill execution');
    expect(p).toContain('OFFERING PARTICIPATION');
  });

  it('prompt: jeden posiadacz, wiele filli → dotychczasowa adnotacja bez zmian', () => {
    const p = buildForm4Prompt('KYMR', 'Kymera', { ...promptBase, holderCount: 1 }, []);
    expect(p).toContain('AGGREGATED: 4 fills');
    expect(p).not.toContain('OFFERING PARTICIPATION');
  });

  const formatter = new TelegramFormatterService();
  const fmtBase = {
    symbol: 'KYMR',
    companyName: 'Kymera Therapeutics, Inc.',
    insiderName: 'BAKER BROS. ADVISORS LP',
    insiderRole: 'Director, 10% Owner',
    transactionType: 'BUY',
    totalValue: 624_999_973.18,
    shares: 4_156_414,
    is10b51Plan: false,
    sharesOwnedAfter: 12_813_656,
    analysis: {
      price_impact: { direction: 'positive', magnitude: 'high', confidence: 0.8 },
      conviction: 1.2,
      conclusion: 'Wniosek.',
      key_facts: ['fakt'],
    },
    priority: 'CRITICAL',
    entryPrice: 173,
  };

  it('formatter: po „@" cena za akcję, wartość łączna osobno, udziały z liczbą podmiotów', () => {
    const msg = formatter.formatForm4GptAlert({ ...fmtBase, pricePerShare: 150.37, holderCount: 4 });
    expect(msg).toContain('BUY 4,156,414 akcji @ $150\\.37 \\(łącznie $624,999,973\\)');
    expect(msg).toContain('Udziały po transakcji: 12,813,656 akcji \\(łącznie 4 podmiotów\\)');
  });

  it('formatter: brak ceny → sama wartość łączna, bez „@"', () => {
    const msg = formatter.formatForm4GptAlert({ ...fmtBase, pricePerShare: null });
    expect(msg).toContain('akcji \\(łącznie $624,999,973\\)');
    expect(msg).not.toContain('akcji @');
  });

  it('formatter: oferta → adnotacja, bez linii Akcja, bez 🎯 i bez ⏸', () => {
    const msg = formatter.formatForm4GptAlert({
      ...fmtBase, pricePerShare: 150.37, isOfferingPurchase: true, qualifiesRealRules: true, realGameStopped: true,
    });
    expect(msg).toContain('Zakup w ofercie');
    expect(msg).not.toContain('Akcja:');
    expect(msg).not.toContain('KWALIFIKUJE');
    expect(msg).not.toContain('Stop gry');
  });

  it('formatter: stop gry → ⏸ zamiast 🎯 (także gdy qualifiesRealRules=true)', () => {
    const msg = formatter.formatForm4GptAlert({ ...fmtBase, qualifiesRealRules: true, realGameStopped: true });
    expect(msg).toContain('Stop gry real');
    expect(msg).not.toContain('KWALIFIKUJE');
    expect(msg).toContain('Akcja: LONG');
  });

  it('isFundFiler: fundusze tak, osoby nie', () => {
    expect(isFundFiler('BAKER BROS. ADVISORS LP (co-filing z 667, L.P., BAKER FELIX)')).toBe(true);
    expect(isFundFiler('RA CAPITAL MANAGEMENT, L.P.')).toBe(true);
    expect(isFundFiler('Weatherman Elizabeth')).toBe(false);
    expect(isFundFiler('Alpert Philip')).toBe(false);
  });

  it('isRealGameStopped: domyślnie stop; tylko jawne "false" go zdejmuje', () => {
    const prev = process.env.REAL_GAME_STOPPED;
    delete process.env.REAL_GAME_STOPPED;
    expect(isRealGameStopped()).toBe(true);
    process.env.REAL_GAME_STOPPED = 'false';
    expect(isRealGameStopped()).toBe(false);
    process.env.REAL_GAME_STOPPED = 'cokolwiek';
    expect(isRealGameStopped()).toBe(true);
    if (prev === undefined) delete process.env.REAL_GAME_STOPPED; else process.env.REAL_GAME_STOPPED = prev;
  });

  it('dispatcher: oferta → DB only offering_participation, przed observation i bez pinga', async () => {
    const sent: string[] = [];
    const telegram = { sendMarkdown: (m: string) => { sent.push(m); return Promise.resolve(true); } };
    const gate = { canDeliverToTelegram: () => Promise.resolve({ allowed: true, count: 0, limit: 5 }) };
    const dispatcher = new AlertDispatcherService(telegram as never, gate as never);
    const r = await dispatcher.dispatch({
      ticker: 'KYMR', ruleName: 'Form 4 Insider BUY', message: 'x',
      isOfferingParticipation: true, isObservationTicker: true,
    });
    expect(r.suppressedBy).toBe('offering_participation');
    expect(r.delivered).toBe(false);
    expect(sent).toHaveLength(0);
  });
});
