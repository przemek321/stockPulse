# Kalendarz walidacji 2026 (utworzony 10.06.2026)

> Daty decyzyjne z planu [PLAN-EDGE-IMPROVEMENTS-2026-06-09.md](PLAN-EDGE-IMPROVEMENTS-2026-06-09.md).
> **Mechanizm przypomnienia**: raport tygodniowy na Telegramie (niedziela 18:00 PL; do 14.11.2026 raport 8h) pokazuje sekcję
> „📅 Kalendarz walidacji" od 14 dni przed terminem do 7 dni po (flaga ZALEGŁY) —
> źródło: `VALIDATION_CALENDAR` w `src/alerts/summary-scheduler.service.ts`.
> Po wykonaniu przeglądu usuń wpis z tablicy (i odhacz tutaj).

## Wiążące definicje metryk — pre-rejestracja 02.07.2026 (PRZED przeglądami)

Ustalone po audycie 02.07 (workflow edge-analysis), bo na danych z czerwca sama definicja
„hit" odwraca werdykt o 180° (discovery BUY: raw hit 4/4, alpha hit 0/4 — okno rajdu XBI +20%).

- **hit 7d** = kierunek surowej ceny: `price7d > priceAtAlert` dla alertów positive
  (odwrotnie dla negative). Alpha NIE wchodzi do definicji hitu.
- **alpha 7d** = `xbiAlpha7d` (fallback `ibbAlpha7d`) — OSOBNE kryterium; edge uznajemy
  tylko gdy przechodzą OBA progi gate'u (jak w zapisie gate'u APLS: „hit ≥60% ORAZ alpha ≥+2%").
- **Raportowanie zawsze w trzech kolumnach**: raw 7d, alpha XBI, alpha IBB + zwrot XBI w oknie —
  żeby odróżnić „pick słabszy od sektora" od artefaktu beta=1.0 w rajdzie. Dla tickerów
  spoza biotechu klinicznego (EYE retail, COR dystrybucja SIC 5122) alpha vs XBI traktować
  jako dolne ograniczenie, nie werdykt (benchmark mismatch).
- **Atrybucja C-suite/Director w analizach**: zawsze SQL-em z `insider_trades.insiderRole`,
  nigdy z boostu/priorytetu alertu (do 02.07 ścieżka boostu miała name-match — „Harvard hole",
  usunięty; starsze alerty mogą nosić skażony priorytet).
- **Za mało danych ≠ fail**: przy N poniżej progu gate'u werdykt brzmi „insufficient N"
  i przesuwamy przegląd — nie forsujemy decyzji (anty-wzorzec, który FIX-16 miał wyeliminować).

## ~~2026-07-09 — APLS Faza 4 review~~ ✅ WYKONANY 10.07 — INSUFFICIENT DATA

**Werdykt** ([APLS-FAZA-4-REVIEW-2026-07-10.md](APLS-FAZA-4-REVIEW-2026-07-10.md)): 0 BUY od
seedu (brak podaży sygnału w rajdzie XBI, nie brak edge) → okno przedłużone do werdyktu 01.09,
licznik gate'u od pierwszego BUY. Wpis zdjęty z VALIDATION_CALENDAR.

<details><summary>Oryginalny zapis gate'u</summary>

- **Co**: ocena okna obserwacyjnego 6 tickerów `biotech_apls` (URGN/ARDX/MNKD/CRSP/AXSM/RCKT), seed 09.06.
- **Gate**: ≥6 BUY events, hit rate 7d ≥60%, median XBI-alpha ≥+2%.
- **Gdzie**: gotowy SQL w [APLS-FAZA-2-RESULTS-2026-05-23.md](APLS-FAZA-2-RESULTS-2026-05-23.md)
  (sekcja „Faza 4 obs window monitoring"); slot 7d działa od P1-06.
- **Decyzja**: promocja do delivery / przedłużenie obs / wycofanie.
- **Pre-werdykt 02.07**: gate matematycznie niespełnialny — **0 discretionary BUY** na 6 tickerach
  od seedu (insiderzy w rajdzie XBI +20% nie kupują; same SELL/GRANT/EXERCISE, AXSM plan-SELL $24.4M).
  To brak PODAŻY sygnału, nie brak edge. Rekomendacja na 09.07: **przedłużenie okna** (np. do
  werdyktu 01.09) + liczyć okno od PIERWSZEGO BUY, nie od daty seedu. Wniosek „brak edge"
  na zerowej próbce byłby błędny.

</details>

## ~~2026-07-25 — przegląd okna obs discovery~~ ✅ WYKONANY 27.07 — BEZ PROMOCJI

**Werdykt** ([DISCOVERY-OBS-REVIEW-2026-07-27.md](DISCOVERY-OBS-REVIEW-2026-07-27.md)): alpha XBI
0/5 (śr. −4.6pp), jedyny alert w reżimie spadkowym (CAI) przegrał też na raw → delivery top-N NIE
włączone, obs do werdyktu 01.09. Kohorta 7 tickerów — segmentować: osobowa (EYE/COR/CAI/SMMT) vs
funduszowa (CBIO/ARTV/PBLS — 10% Owner co-filing, klasa nietestowana w V5). Bug varchar(100)
naprawiony (DATA GAP CBIO/ARTV/PBLS). Wpis zdjęty z VALIDATION_CALENDAR.

<details><summary>Oryginalny zapis gate'u</summary>

## 2026-07-25 — przegląd okna obs discovery (Pakiet 2)

- **Co**: jakość kandydatów auto-zarejestrowanych przez `form4-discovery` od 10.06.
- **Sprawdź**: `SELECT * FROM tickers WHERE sector='healthcare_discovery'` + ich alerty
  obserwacyjne z price7d/xbiAlpha7d; rozkład mcap/ról; zero pump-class.
- **Decyzja**: włączenie delivery **top-N** (max 1-2/tydz najwyższy conviction) /
  przedłużenie obs / korekta filtrów. Też: przycinanie uniwersum discovery
  (brak auto-expiry — celowo odłożone do tego przeglądu).
- **Kontekst**: [PAKIET-2-DISCOVERY-2026-06-10.md](PAKIET-2-DISCOVERY-2026-06-10.md).

</details>

## ~~2026-08-25 — FIX-16 shadow review~~ ✅ WYKONANY 25.08 — INSUFFICIENT N (1/6)

**Werdykt** ([FIX-16-SHADOW-REVIEW-2026-08-25.md](FIX-16-SHADOW-REVIEW-2026-08-25.md)):
N=1 `would_uncap` (HIMS 10.08, kierunek potwierdzony −10.8% 7d) < gate 3 → cap zostaje,
shadow przedłużony, **review #2: 2026-11-15** (po Q3 earnings; wcześniej przy N≥3).
Niuans: HIMS i tak stłumiony przez `gpt_missing_data` — uncap sam nie dostarczyłby shorta.

**Review #2 ✅ WYKONANY 25.11 (termin 15.11) — INSUFFICIENT N (2/9)**
([FIX-16-BULLISH-8K-REVIEW-2026-11-25.md](FIX-16-BULLISH-8K-REVIEW-2026-11-25.md)): 2 `would_uncap`, oba HIMS (10.08 i 09.11),
kierunek potwierdzony także od ceny 1h (short +10,2% / +7,3% brutto) → cap zostaje, shadow dalej. Interakcja z tłumieniem:
dispatcher tłumi każdy `isConsensusGap` niezależnie od conviction, więc sama drabinka nie dostarczy alertu — ewentualny deploy
wymaga osobno pre-zarejestrowanego wyjątku w dispatcherze. **Review #3: 2027-03-15** (po Q4; wcześniej przy N≥3).

- **Co**: czy asymetryczny cap R1 (extreme miss bez capu) ma poparcie w danych.
- **Query**: `SELECT "gptAnalysis"->'fix16_shadow' FROM sec_filings WHERE "gptAnalysis" ? 'fix16_shadow'`.
- **Gate**: N≥3 `would_uncap=true` z kierunkiem zgodnym (stock spadł po extreme missie —
  sprawdź price outcomes). Q2 earnings (lipiec) powinno dostarczyć próbkę.
- **Decyzja**: deploy drabinki z `src/sec-filings/utils/fix16-shadow.ts` / dalej shadow.
- **Stan 02.07**: N=0 (zero capów FIX-12 od wdrożenia 09.06). Jeśli do ~15.08 N<3 —
  przesunąć review z wyprzedzeniem, nie decydować na N=1-2. Uwaga: Alpha Vantage free
  25 req/dzień może być wąskim gardłem danych konsensusu w szczycie Q2.
- **Kontekst**: HIMS 11.05 stracony short −19.7% 1d; [SPRINT-19-BACKLOG.md](SPRINT-19-BACKLOG.md) FAZA 3.

## ~~2026-09-01 — werdykt „czy system ma edge"~~ ✅ WYKONANY 01.09 — EDGE NIE WYKAZANY (insufficient N)

**Werdykt** ([WERDYKT-EDGE-2026-09-01.md](WERDYKT-EDGE-2026-09-01.md), 57 alertów / 51 zdarzeń, zweryfikowany
2 ślepymi przeliczeniami + 4 recenzjami): system ≠ „bez edge" (REGUŁY §5 nie stopuje gry), ale edge NIE
wykazany. Klasa Form 4 BUY bez FUND (16 zdarzeń): hit 81% ✅, alpha śr +1.6 ❌ / med +2.2 ✅ → nierozstrzygnięte;
**zwrot REALIZOWALNY** (price1h→7d, 19/23 alertów po sesji, gap +4%) = 0.0% brutto / −1.0% netto.
**C-suite BUY (8 zdarzeń): hit 100%, α +4.9pp [CI>0], REAL +1.0% netto** — hipoteza wiodąca, N za małe.
Discovery osobowa: hit 79%, α +1.4/med +1.2 → bez promocji. FUND N=4, APLS 0 BUY → insufficient (teza
„APLS redundantne" FAŁSZYWA — kod pomija istniejące tickery; kohorta zostaje). Delivered grywalne: 3 alerty,
REAL −0.7%. 8-K Material Event GPT 1/7. Wpis zdjęty z VALIDATION_CALENDAR; następny: **01.11 werdykt #2**.

<details><summary>Oryginalny zapis gate'u</summary>

- **Co**: powtórka forward-analizy z [REPORT-2026-06-09-EDGE-ASSESSMENT.md](REPORT-2026-06-09-EDGE-ASSESSMENT.md)
  na alertach post-fixowych: signed return 3d **i 7d**, hit rate, XBI-alpha, per reguła.
- **Oczekiwane**: ~20-30 niezależnych alertów z 7d outcome (core + APLS + discovery).
- **Baseline do porównania**: all-time 0.00% signed 3d / hit 52%; post-fix +3.03% / 73% (N=11).
- **Decyzja**: kontynuować / korygować / zwijać.
- **Noty z audytu 02.07** (uwzględnić w analizie): (1) delivered=0 od 04.06 — werdykt musi
  rozdzielić jakość SYGNAŁÓW (DB-only obs) od jakości SELEKCJI delivery, której forward nie
  przetestował; (2) INSIDER_CLUSTER i INSIDER_PLUS_OPTIONS martwe, INSIDER_PLUS_8K ~martwy
  (okno 24h po czasie ingestii vs mediana latencji Form 4 = 69h) — cisza korelacji to artefakt
  architektury, NIE zasługa throttle; (3) tempo alertów 6/2/2/1 na tydzień — przy tempie
  końca VI werdykt stanie na ~20-23 z 7d (dolny brzeg), sprawdzić licznik ~20.07;
  (4) obserwacje z czerwca dzielą jedno okno rynkowe (rajd XBI) — nie są niezależne.

</details>

## ~~2026-11-01 — werdykt #2 + przegląd discovery #2~~ ✅ WYKONANY 31.10/01.11 — **BEZ EDGE (kryterium spełnione) → STOP GRY (REGUŁY §5)**

**Werdykt** ([WERDYKT-EDGE-2026-11-01.md](WERDYKT-EDGE-2026-11-01.md), 92 alerty / ślepe przeliczenie SQL zgodne): klasa Form 4 BUY
bez FUND **N=29 zdarzeń, hit 62%, mediana REAL −1.37% ≤ −1%** → pre-zarejestrowane kryterium „bez edge" odpala (odporne na
warianty: bez sklejania, z FUND, bez PRE, tylko T1). Forward ≥01.09: hit 42%, med REAL −5.7% — każdy podsegment ujemny.
Discovery bez promocji (med α +0.03, med REAL −5.3; Director-only CI REAL cały <0). Sub-gate C-suite #2: T1 6/10 FAIL 4/5
(med REAL −8.1), T2 4/10 (bug licznika — escapy MarkdownV2 w nazwisku — naprawiony). Jedyny plus: core+rdzeń+ (8 zdarzeń, hit 88%,
med REAL +0.69, N<20) → to mierzy przegląd rdzeń+. Teczki zamknięte: stale-filing (0), reżim IX–X (α −1.1). API Anthropic bez
kredytów od 27.10 (20 8-K + SRRK/RAPP Form 4 bez analizy). Decyzje usera otwarte: pomiar vs sunset, Director-only w discovery,
agenci etap 2, Pi 5, API A/B.

<details><summary>Oryginalny zapis gate'u (01.09 + 23.09)</summary>

- **Statystyka alpha = MEDIANA** (oryginalny zapis APLS); średnia obok. Bramka: hit 7d ≥60% ∧ med α ≥+2pp.
- **Trzeci warunek każdej promocji: REAL** — mediana `price1h → price7d` po 1% kosztów > 0.
- **Sub-gate C-suite** (rola z `insider_trades.insiderRole`, `isCsuiteRole`): N≥10 zdarzeń C-suite BUY
  (discovery+core), hit ≥60% ∧ med α ≥+2pp ∧ REAL>0 → promocja TYLKO C-suite BUY z discovery do delivery (🎯).
  Director-only zostaje w obs niezależnie. Stan 01.09: 8 zdarzeń, wszystkie warunki spełnione, brakuje N.
  **✅ Wyzwalacz odpalił 18.09 (N=10), przegląd 23.09 → BEZ PROMOCJI**
  ([CSUITE-SUBGATE-REVIEW-2026-09-23.md](CSUITE-SUBGATE-REVIEW-2026-09-23.md)): gate przeszedł na medianie
  in-sample (7/10 zdarzeń sprzed pre-rejestracji), out-of-sample (INBX/ATEC/RLMD) hit 67%, med REAL **−6.68%**,
  śr REAL T1 −1.23% (−271 PLN), gap do pierwszej ceny med +7.3%, chase guard blokuje 8/10. **Gate #2 (wiążący
  od 23.09)**: tylko zdarzenia T1 z `first_at ≥ 02.09`; N≥10 ∧ hit ≥60% ∧ med α ≥+2 ∧ **med REAL >0 ∧ śr REAL >0
  ∧ ≥30% wchodzalnych (gap ≤3%)**; zdarzenie = ten sam insider/symbol w ≤7 dniach kalendarzowych po
  `transactionDate`; tier z grupy wyzwalacza w jednym filingu. Stan 23.09: N=3, FAIL. Chase guard bez zmian.
  Bugi naprawione: ping bez kontroli `ok:true` (18.09 nie dotarł), atrybucja roli z okna 14d zamiast z
  transakcji wyzwalającej (fantomowe INBX #2508).
  Wyzwalacz wczesny (bez zmian): przegląd sub-gate'u odpala w dniu, w którym N osiągnie 10 (nie czekamy na 01.11) —
  licznik `scripts/csuite-gate.sh` (cron pn-pt 23:45, log `logs/csuite-gate.log`, jednorazowy ping Telegram
  przy N≥10; `--print` = tabela zdarzeń). SQL = wierna kopia whitelisty `isCsuiteRole` (`scripts/sql/csuite-gate.cte.sql`).
- **Tier-2 C-suite (pre-rejestracja 01.09 wieczór, wdrożone tego dnia)**: próg discovery dla ról C-suite
  obniżony **$500K → $100K** (Director zostaje na $500K; APLS bez zmian). Uzasadnienie: backtest V5 H2 —
  C-suite BUY 7d ≥$100K N=25 d=+0.94 hit 80% vs ≥$500K N=17 d=+1.08 hit 82% (efekt płaski, próg kosztuje
  ~1/3 podaży); forward Director-only α −1.4pp → tylko C-suite. Kohorta **T2 ($100-500K) liczona OSOBNO**
  od T1 (≥$500K, sub-gate #1 bez zmian); T2 ma własny identyczny gate (N≥10 ∧ hit ≥60% ∧ med α ≥+2 ∧ REAL>0)
  → promocja C-suite BUY T2. Ryzyko do obserwacji: mniejsze zakupy = mniejszy sygnał? (backtest mówi nie).
- **FUND** = co-filer jest ENCJĄ w nazwie (CAPITAL/FUND/LP/LLC/PARTNERS/ADVISORS/MANAGEMENT/HOLDINGS/TRUST),
  niezależnie od tagu „10%" (case IMTX #2490). Decyzje o FUND dopiero przy N≥10 zdarzeń.
- **Benchmark**: capture XLV (instrumentacja); SIC 283x/2836 → XBI, inne healthcare → XLV; alerty sprzed
  wdrożenia nadal vs XBI/IBB. Do 01.11 XBI wiążący.
- **Zdarzenia**: symbol + kierunek, łańcuch ≤7 dni. Joint filers (SMMT-class: 2 Form 4 na jedną wspólną
  transakcję) = 1 zdarzenie. Alerty z zamrożonym notowaniem (5 identycznych slotów — SEM #2441, delisting)
  **wykluczone** z metryk (`price_frozen`).
- **APLS**: liczone łącznie z discovery (ta sama metryka BUY ≥$500K 7d); osobnego gate'u brak.
- **Teczka**: stale-filing trap (≥3 alerty z latencją >30d → osobno, inaczej zamknąć); reżim IX-X (α byczych
  med ≥+2pp przy N≥12); 8-K Material Event GPT (1/7) — N≥10 → decyzja obs/sunset.
- **Werdykt systemowy #2**: „bez edge" (stop gry, REGUŁY §5) tylko gdy klasa Form 4 BUY bez FUND: hit <60%
  LUB mediana REAL ≤ −1% przy N≥20 zdarzeń. Inaczej: kontynuacja / promocja wg sub-gate'ów.

</details>

## 2027-02-01 — werdykt #3 „core + rdzeń+" (pre-rejestracja 01.11.2026, WIĄŻĄCA; łączony z przeglądem rdzeń+)

- **Stan wyjściowy**: stop gry real (REGUŁY §5) od 01.11.2026; system = pomiar bez kapitału (jeśli user wybierze „pomiar", nie sunset).
- **Klasa**: Form 4 Insider BUY bez FUND na tickerach `sector='healthcare'` (core zwalidowany + rdzeń+, w tym auto-promowane large-capy);
  zdarzenia symbol+kierunek ≤7d; rola z transakcji wyzwalającej; metryki jak 01.09 (hit raw, α med vs XBI, REAL = price1h→7d, NET −1%).
- **Zdjęcie stopu gry** (tylko dla 🎯 z rdzenia): **N ≥ 10 zdarzeń forward (sentAt ≥ 01.11.2026) ∧ hit ≥60% ∧ med REAL >0 ∧ śr REAL >0
  ∧ ≥50% wchodzalnych (gap ≤3%)**. Stan 01.11: N=0 forward (in-sample 8 zdarzeń: hit 88%, med REAL +0.69 — NIE liczą się).
- **Sunset gry** (system zostaje jako research albo wyłączony — decyzja usera): N ≥ 10 i którykolwiek próg ✗, **albo N < 5 do 01.02.2027**
  (podaż ~1/mies. nie wystarcza na pomiar — kontynuacja bez końca jest anty-wzorcem).
- **Sub-gate C-suite #2** (T1 forward ≥02.09) trwa równolegle do N=10, własne progi z 23.09; T2 osobno (licznik po fixie escapów).
- **Teczki**: gap-band (N≥10 w paśmie >7%), Form 4 SELL jako short (N≥20 zdarzeń → ocena informacyjna, nie gra), FUND (N≥10).
- **Doprecyzowanie 01.11.2026 (przy N=0, przed jakimikolwiek danymi)**: „REAL" w progach werdyktu #3 = **NET** (price1h→7d
  minus 1% kosztów), jak trzeci warunek każdej promocji z 01.09 — zdjęcie stopu gry to promocja. Licznik pokazuje obie wartości.
- **Zmiana warunków 05.11.2026 (odnotowana, nie zmienia progów)**: backend GPT pipeline'u Form 4 / 8-K przeniesiony z Messages API
  na most `claude -p` (`~/claude-bridge/`, decyzja usera — bez doładowania kredytów). Model ten sam (`claude-sonnet-4-6`), ścieżka
  inna (Claude Code dokłada własny kontekst). **Luka danych 27.10 11:35 UTC – 05.11 ~17:50 PL**: filingi bez analizy GPT
  (8-K → `gpt_missing_data`, Form 4 discovery/rdzeń bez wiersza w alerts). Przy werdykcie #3 raportować alerty sprzed/po 05.11 osobno.
- **Bugfix 05.11.2026 (odnotowany, nie zmienia progów)**: wybór Exhibit 99.1 dla 8-K Item 2.02 (`selectExhibit991`). Przed fixem
  59 historycznych 2.02 (LLY, ELV, MOH, AMGN, UNH, VRTX, ISRG, HUM…) szło do GPT bez press release → `gpt_missing_data`/brak alertu.
  Skutek dla pomiaru: od 06.11 więcej 8-K Earnings z realną analizą GPT — przy przeglądach bullish-8K / FIX-16 (15.11) i ME8K
  porównywać alerty 2.02 sprzed/po fixie osobno (wcześniejsza cisza tych tickerów to artefakt, nie brak zdarzeń).
- **Bugfix 25.11.2026 (odnotowany, nie zmienia progów; decyzja usera)**: dane konsensusu dla 8-K Item 2.02
  ([raport](FIX-16-BULLISH-8K-REVIEW-2026-11-25.md) §3 i §4). Przed fixem (a) EPS z Finnhub pochodził często z POPRZEDNIEGO kwartału
  (6 z 9 zapisów `fix16_shadow`; HCA/ENSG/TDOC dostały cap `consensus_miss` przy faktycznym beacie), (b) `extractRevenue` łapał
  prognozę całoroczną (HIMS +329%, UHS +304%). Po fixie: przy nieaktualnym Finnhub EPS = brak danych → bycze 2.02 idą do
  `bullish_no_consensus_data`, niedźwiedzie nie dostają capa z cudzego kwartału (mogą być dostarczone). **Alerty 2.02 raportować
  osobno przed / od 26.11.2026**; etykiety `consensus_*` i `bullish_no_consensus_data` sprzed tej daty są częściowo artefaktem błędu.
- **Instrumentacja WDROŻONA 01.11.2026**: linia `W3` w `logs/csuite-gate.log` (`scripts/sql/werdykt3-gates.sql`, jednorazowy ping
  przy N≥10); linia `ME8K` = 8-K Material Event GPT od 01.09 liczony po `ruleName` (stan 01.11: N=5/10 zdarzeń, hit 60%, med NET −1.05,
  wszystkie stłumione jako `bullish_8k_no_edge`/`gpt_missing_data`); capture **XLV** (`xlvAtAlert` + sloty 1d/3d/7d) od 01.11 —
  alerty sprzed wdrożenia mają null. Reguła benchmarku (SIC 283x → XBI, reszta → XLV) obowiązuje dopiero od werdyktu #3.

## ~~N=10 — 8-K Material Event GPT: decyzja obs/sunset~~ ✅ WYKONANY 01.12.2026 — OBSERWACJA ZOSTAJE

[Raport](ME8K-REVIEW-2026-12-01.md). N=10 zdarzeń, hit 70%, med REAL +0,58% — ale podział: **bycze 3/6, med REAL −1,4%**
(i tak tłumione bramką byczych 8-K), **niedźwiedzie 4/4, med REAL +7,6%** (wynik niosą SMMT 16.11 i GDRX 23.11; łącznie
z próbą z 01.09 niedźwiedzie 4/7). Decyzja usera: bez sunsetu, bez promocji, kod pipeline'u bez zmian. Nowy licznik
`ME8KB` (sama strona niedźwiedzia, `scripts/sql/werdykt3-gates.sql`); **punkt kontrolny: N≥10 zdarzeń niedźwiedzich
albo 15.03.2027**, zależnie co pierwsze.

## 2027-03-15 — FIX-16 shadow #3 + bullish-8K gate #3 + ME8K niedźwiedzie (po Q4 earnings; zapis 25.11.2026, dopisek 01.12)

Kryteria bez zmian wobec poprzednich przeglądów ([raport #2](FIX-16-BULLISH-8K-REVIEW-2026-11-25.md)):

- **FIX-16**: N≥3 `would_uncap=true` z kierunkiem zgodnym (stan 25.11: 2/9, oba HIMS). Query:
  `SELECT "gptAnalysis"->'fix16_shadow' FROM sec_filings WHERE "gptAnalysis" ? 'fix16_shadow'`. Samo spełnienie progu nie
  wystarcza do deployu — drabinka nie zmienia dostarczania bez wyjątku w dispatcherze (do osobnej pre-rejestracji).
- **Bullish-8K**: pełne query 4 powodów (`alertDirection='positive'`); zawęzić tylko gdy hit 7d >55% ORAZ średnia dodatnia
  (stan 25.11: N=30, hit 43%).
- **Wyjątek `ma`** (`bullish_8k_no_edge`, `catalystType='ma'`): przy N≥3 hit ≥2/3 → rozważyć (stan: ABBV ✅, ABBV ✗, UHS #2545 w pomiarze).
- **Beaty EPS >+100%** (byczy 2.02): przy N≥3 i ≥2/3 z REAL 7d <0 → rozważyć kierowanie do DB-only (stan: 2/2 przeciw callowi).
- **8-K Material Event GPT, strona niedźwiedzia** (dopisek 01.12.2026, [raport](ME8K-REVIEW-2026-12-01.md)): licznik `ME8KB`
  (stan 01.12: N=4/10, hit 4/4, med REAL +7,63%, wchodzalne 3/4); przegląd tu albo wcześniej przy N≥10. Raportować hit,
  medianę i średnią REAL oraz wynik bez dwóch największych zdarzeń; próg decyzji nie jest pre-zarejestrowany.
- Alerty 2.02 sprzed i po 06.11 (fix Exhibit 99.1) raportować osobno. Dwa znane błędy danych konsensusu (prognoza całoroczna
  w `extractRevenue`, poprzedni kwartał z Finnhub) — jeśli do tego czasu zostaną naprawione, dzielić próbkę także po dacie poprawki.

## Co kwartał od 2027-02-01 (01.02 / 01.05 / 01.08 / 01.11) — HORYZONT forward, przebieg ŚLEPY (pre-rejestracja 08.11.2026, WIĄŻĄCA)

Teczka: [TECZKA-HORYZONT-FORWARD-2026-11-08.md](TECZKA-HORYZONT-FORWARD-2026-11-08.md). Backtest offline (zero zmian
w produkcji): pobranie Form 4 + cen, `horizon_forward.py status` → **tylko liczności epizodów forward** (pierwszy
filing ≥ 08.11.2026, 28 tickerów G1) do dziennika teczki. **Spojrzenie 1 przy N ≥ 20 z pełnym 63 sesji**
(realnie ~połowa 2028), spojrzenie 2 przy N ≥ 40 lub 01.05.2030; α 0,025 na spojrzenie; POTWIERDZONA / OBALONA /
NIEROZSTRZYGNIĘTA wg teczki. **Nie wpływa na werdykt #3** (01.02.2027 będzie 0–2 pełnych epizodów). NIE sygnał.

## ~~2026-09-07 — bullish-8K gate revisit (90d od P1-02)~~ ✅ WYKONANY 07.09 — BEZ ZAWĘŻENIA

**Werdykt** ([BULLISH-8K-GATE-REVIEW-2026-09-07.md](BULLISH-8K-GATE-REVIEW-2026-09-07.md)): pełne query
N=16, hit **50%** (≤55%), signed +0.95%, α med −4.0, REAL med −0.1% → gate zawężenia NIE odpala, bramka
zostaje. Teczka: sub-hipoteza `bullish_no_consensus_data` (6: hit 83%, +6.4%, ale THC-outlier; kryterium
N≥10 ∧ hit ≥60% ∧ med α ≥+2 ∧ REAL>0) i wyjątek `ma` (N=2 <3, odłożone). **Przegląd #2: 15.11** (z FIX-16 #2).

**Przegląd #2 ✅ WYKONANY 25.11 (termin 15.11) — BEZ ZAWĘŻENIA**
([FIX-16-BULLISH-8K-REVIEW-2026-11-25.md](FIX-16-BULLISH-8K-REVIEW-2026-11-25.md)): pełne query N=30, hit **43%** (≤55%),
signed −0,88%, α med −4,0, REAL med −1,0% netto; nowe od 01.09: N=14, hit 36%. **Sub-hipoteza `bullish_no_consensus_data`
ZAMKNIĘTA** (N=9, hit 78%, REAL +2,6% netto, ale med α −0,6 pp; przy N=10 maksymalnie +1,3 <+2). Wyjątek `ma`: N=2 (1/2),
UHS #2545 w pomiarze do ~03.12 → przegląd #3. Nowa obserwacja do przeglądu #3: byczy 2.02 z beatem EPS >+100% (OSCR 06.08,
MRNA 06.11 — oba przeciw callowi; kryterium: N≥3 i ≥2/3 z REAL 7d <0 → rozważyć DB-only). **Przegląd #3: 2027-03-15.**

- **Wynik pełnego query na 01.09** (4 powody, positive, 7d): N=16, hit **50%**, signed +0.95%, α −2.32pp ·
  med −4.0, REAL +1.0% → gate zawężenia NIE odpala. Sub-hipoteza `bullish_no_consensus_data` (6: hit 83%,
  +6.4%, α śr +4.2 / med +1.3, THC +27% dominuje). `gpt_missing_data` positive: hit 33%, α −6.2 (odwrócenie
  wobec „6/9, +2.1%"). `bullish_8k_no_edge` `ma`: N=1 → odłożone.

- **Query**: alerty `nonDeliveryReason IN ('bullish_8k_no_edge','bullish_no_consensus_data')`
  + price outcomes 1d/3d/7d. **UWAGA (audyt 02.07)**: priorytet suppression maskuje bullish —
  byczy 8-K z missing-data ląduje w `gpt_missing_data` (case: SEM 01.07 positive), z gap
  konsensusu w `consensus_*`. Query MUSI objąć też
  `alertDirection='positive' AND "nonDeliveryReason" IN ('gpt_missing_data','consensus_miss')`,
  inaczej bilans gate'a zaniżony o klasę, która historycznie wygrywała (6/9, +2.1%).
- **Gate**: hit suppressed >55% i średnia dodatnia → **zawęzić** gate (np. tylko
  1.01/7.01-contract zostaje stłumione). Odpala też wcześniej przy N≥10 suppressed.
- **Bilans na 02.07 (N=2, prowadzić na bieżąco)**: MOH 10.06 uratowany (raw −0.9%, α −10.4%)
  vs ABBV 22.06 wycięty katalizator M&A (raw **+16.1%**, α +5.4%) — 1:1. Tagować po
  `catalyst_type`: hipoteza, że gate projektowany pod earnings-hype nie powinien łapać `ma`
  (decyzja przy N≥3 dla tej kategorii).
- **Update 10.07**: SEM #2441 (byczy 8-K przez `gpt_missing_data` — klasa maskowana!) 7d:
  raw 0.00%, α **−3.8%** → tłumienie zasadne. VRTX #2442 (07.07, `bullish_8k_no_edge`) —
  trzeci przypadek wprost, 7d ~14.07. Bilans gate'ów tłumiących bullish: 2 zasadne
  (MOH, SEM) / 1 kosztowny (ABBV M&A) / 1 w toku (VRTX).
- **Update 10.08**: VRTX #2442 domknięty: 7d raw **−9.8%**, α **−6.0%** → tłumienie zasadne.
  OSCR #2473 (06.08, byczy 2.02 przez `gpt_missing_data` — klasa maskowana): GPT LONG
  conv 0.30 na EPS beat „+179.5%" ($1.10 vs $0.39) przy braku MLR/przychodów/guidance
  w tekście; rynek **−12.1% 1d / −5.9% 3d** (7d w pomiarze). Beat najpewniej artefaktem
  GAAP vs adjusted-konsensus; guard missing-data uratował najgorszy byczy call w historii
  pomiaru. Bilans: **4 zasadne (MOH, SEM, VRTX, OSCR) / 1 kosztowny (ABBV M&A)**.
  Hipoteza do przeglądu 07.09: ekstremalne beaty (>+100%) traktować jak FIX-16 misses —
  podejrzenie niezgodności definicji EPS, nie euforii.
- **Kontekst**: [PLAN-EDGE-IMPROVEMENTS-2026-06-09.md](PLAN-EDGE-IMPROVEMENTS-2026-06-09.md) §2.P1, commit `44732fc`.

## ~~2026-09-29 — audytor shadow-run #1 (etap 1 agentów)~~ ✅ WYKONANY 29.09 — WERDYKT (a)

- **Nie jest gate'em systemu** (nie w `VALIDATION_CALENDAR` raportu 8h) — zapis dla porządku.
- 61 alertów (#2452–#2512) + SEM #2441: **1 P1 TRUE** (SEM PRICE_FROZEN), **25 P2, FP-rate 0/25**
  (20× gap — KURA/INBX/ATEC/RLMD z werdyktu 23.09 4/4, dostarczony PODD #2470 SHORT −18,4% nieosiągalny;
  4× dostarczone 8-K z ceną wejścia = zamknięcie; ABBV „wcześniej zapowiedziane" M&A), 0 AMBIGUOUS.
  Raport: [AUDITOR-SHADOW-RUN-2026-09-29.md](AUDITOR-SHADOW-RUN-2026-09-29.md).
- Werdykt **(a)**: 02 MCP + 04 LLM **po 01.11** (dziś 0 przypadków dla LLM). `AUDITOR_ENABLED=false` do decyzji.
- Obserwacje raport-only dla werdyktu #2: `price1h` alertów w sesji po ~15:00 NY = kurs następnej sesji (ELV
  #2446/#2447 „+3.8% po 1h" to poniedziałek 10:00 NY); 8-K 48/53 poza sesją; wniosek GPT ucinany do 300 zn.

## 2027-02-01 (lub N=20) — przegląd „dip research" (pre-rejestracja 27.10.2026, WIĄŻĄCA; narzędzie POZA aplikacją)

Osobna odnoga (decyzja usera 27.10): `~/dip-research/dip_research.py` (Python stdlib, własny SQLite, cron 15:00 PL,
LLM przez `claude -p`). Codzienny top-10 spadków poprzedniej sesji + rekomendacja ⭐ 0–3 tickerów. **NIE-sygnał wg
REGUŁ GRY.** Metryka (szczegóły w `~/dip-research/README.md`): rekomendowane ⭐, wejście open(+1 sesja), koszt 1%:
mediana REAL 3d i 7d > +2%, hit 7d ≥ 60%, N ≥ 20; kontrola = cały top-10 i outlook HIGH. N < 10 do 01.02 → INSUFFICIENT.
Niespełnione → narzędzie bez rekomendacji „co kupić" albo sunset. Liczenie: `dip_research.py --review`.

## 2027-02-01 (lub N=10) — przegląd „rdzeń+" large-cap (pre-rejestracja 19.10.2026, WIĄŻĄCA)

- **Decyzja usera 19.10.2026** (po tygodniu 11–18.10 z 0 dostarczonych; „poszerzenie rdzenia o duże spółki typu
  PFE"): (1) 6 tickerów discovery o mcap ≥ $10 mld **przeniesione do rdzenia** (PFE, BSX, COR, ELAN, COO, SMMT —
  `sector='healthcare'`, `observationOnly=false`, ta sama reguła co 27; UPDATE `tickers` 19.10, nota `rdzeń+`);
  (2) discovery auto-rejestruje kandydata z mcap ≥ `DISCOVERY_LARGECAP_DELIVERY_MCAP_MLN` (10 000) od razu jako
  delivery. Rdzeń = **33** tickery. Zmiana PRZED werdyktem #2 — alerty rdzeń+ mają własną datę i listę symboli,
  werdykt #2 liczy zdarzenia do 01.11 bez nich osobno (filtr: symbol w liście rdzeń+ lub `tickers.notes LIKE '%rdzeń+%'`).
- **Dane in-sample, na których oparto decyzję** (alerty Form 4 BUY discovery z domkniętym 7d, 19.10): mcap ≥ $10B
  **N=9** (7 zdarzeń): hit REAL 78%, med REAL +1,0%, med gap 1,6%, wchodzalne 78%; mcap < $10B N=29: hit 28%,
  med REAL −5,3%, med gap 3,5%, wchodzalne 41%. Próg $10B dobrany PO obejrzeniu danych → to hipoteza, nie dowód.
- **Metryka (wiążąca)**: dostarczone alerty `Form 4 Insider BUY` na tickerach rdzeń+ (lista + auto-promowane),
  liczone od 19.10.2026, outcome 7d. **REAL = od `price1h` (pierwsza osiągalna cena), nie od `priceAtAlert`.**
  Progi: **N ≥ 10**, hit REAL ≥ 60%, med REAL > 0, wchodzalne (gap ≤ 3%) ≥ 60%. Decyzja przy N=10 albo
  **01.02.2027**, co pierwsze. Nie spełnione → 6 tickerów wraca do observation, auto-promocja off. N < 5 do
  01.02 → INSUFFICIENT, bez promocji dalszej (nie przedłużać w nieskończoność).
- **Koszt uboczny, przyjęty świadomie**: 8-K tych 6 spółek też lecą przez pełną regułę (2.02/5.02 z GPT, bullish
  gate, material-event obs) — jak rdzeń; SELL C-suite/Director → GPT → `sell_no_edge` DB-only (jak rdzeń); nogi
  korelacji (`storeSignal`) dla rdzeń+ AKTYWNE jak w rdzeniu (guard discovery w `form4.pipeline.ts` kluczowany na
  sektorze `healthcare_discovery` — de facto martwe okno 24h, audyt 02.07). Świeża instalacja: seed czyta grupę
  `rdzen_plus_largecap` z JSON (zweryfikowane `readUniverseTickers` 19.10). Discovery nadal pre-filtruje rejestrację (C-suite ≥ $100K / Director ≥ $500K),
  po rejestracji obowiązują progi rdzenia (Director ≥ $100K).

## Wcześniejsze gate'y (dla porządku)

- ~~2026-05-25 — FIX-13 Faza 3 decision deadline~~ (osobny wątek, Plan v3)
- **lipiec 2026** — FIX-10b forward validation (Q2 earnings; kryteria w
  [FIX-10b-VALIDATION-CRITERIA.md](FIX-10b-VALIDATION-CRITERIA.md): 20 alertów Item 2.02,
  ≥85% z 2+ liczbami, 0% regresji MRNA-class) — bez sztywnej daty, naturalnie
  wyjdzie przy przeglądach 09.07/25.07.
