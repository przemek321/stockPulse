# StockPulse — CHANGELOG (historia zmian)

> Oś czasu wydzielona z CLAUDE.md 15.06.2026, żeby plik instrukcji został zwięzły
> (ładuje się do kontekstu co sesję). **To jest archiwum „jak doszliśmy" —
> CLAUDE.md opisuje „jak działa teraz".** Pełny pre-cleanup tekst CLAUDE.md jest
> odzyskiwalny przez `git show <commit>:CLAUDE.md`. Wyczerpujące szczegóły każdej
> zmiany: `git log` + pliki `doc/` linkowane niżej.

---

## Lipiec–listopad 2026 — walidacja forward, przeglądy, agent-audytor, werdykt #2, migracja na Pi 5

Faza pomiaru: żaden przegląd nie zmienił reguł sygnałowych. Przeglądy i werdykty w
[KALENDARZ-WALIDACJI-2026.md](KALENDARZ-WALIDACJI-2026.md). Hashe z `git log`:

- **27.06** `c20e7de` autostart czeka na NTP (RTC bez baterii → 1970); `0b0bc8f` watcher discovery na cronie.
- **02.07** `d1c1f73` `isCsuiteRole` role-only wszędzie („Harvard hole"); `19db864` znacznik 🎯 KWALIFIKUJE
  dla delivered Form 4 Insider BUY (reguły gry real [REGULY-GRY-REAL-2026-07-02.md](REGULY-GRY-REAL-2026-07-02.md));
  `5fa7eeb` backtest H7 cluster-BUY INSUFFICIENT_N.
- **05–06.07** `b56b720` escapowanie MarkdownV2 w raporcie 8h; `bbbb597` wyszarzenie stłumionych na timeline.
- **10.07** `97729df` APLS Faza 4 — INSUFFICIENT DATA. **27.07** `46ce4e0` przegląd discovery — bez promocji,
  fix varchar insiderName (DATA GAP).
- **01.08** `2bfd48f`/`2de090f` cotygodniowy backup (cron nd 03:15) + kopia off-site na Telegram (AES-256).
- **10.08** `da4a052` filtr RULE + localStorage na Signal Timeline; `3acb8b7`/`4323fe7` porządki frontendu.
- **01.09 — werdykt #1 (edge nie wykazany)**: `b8e79e6` 8-K Material Event GPT → observation
  (`material_event_obs`); `f988c6c` `getQuote` odrzuca notowania >7d (SEM zamrożone sloty); `f95a3e0` sub-gate
  C-suite BUY (licznik SQL + cron 23:45 + badge „C"); `25e783e` discovery tier-2 C-suite ≥$100K; `f420940` SEM i WBA
  usunięte z `tickers` i JSON uniwersum (delisting). **02.09** `0352b34` jedna strefa czasu (PL) dla usera.
- **23.09** `88f8188` sub-gate C-suite #1 — bez promocji (7/10 in-sample; forward REAL −7%, 0 wchodzalnych);
  gate #2 od 02.09. **27.09** `bfd9f42` csuite-gate catch-up co godzinę.
- **19.10** `81c4ea1` rdzeń+ (large-cap ≥ $10B z discovery → delivery; 6 tickerów promowanych). **22.10** `6e01038` sprawdzenie
  wejścia nocnego (Polygon after-hours) — negatywne. **27.10** `4300b5a` dip research POZA aplikacją (`~/dip-research/`).
- **26–27.09 — ESLint strict + TS strict** (`98ded99`..`db87781`): flat config strict-type-checked BE+FE z baseline
  suppressions (blokuje tylko NOWE błędy), `strict: true` w backendzie (159 pól encji `!`, `errMsg()/errCode()`),
  frontend TS 4.9 → 5.9, CI GitHub (required checks backend+frontend), hook lint-changed.
- **29.09 — agent-audytor shadow-mode (etap 1)**: `a623d84` zod manifest, `f9b4f88` encja `agent_findings`,
  `f3b0ba2` 13 checków deterministycznych + fixture z 8 realnych alertów, `a1a2756` orkiestrator + CRON */15,
  `4d8780c` CLI shadow-run; raport [AUDITOR-SHADOW-RUN-2026-09-29.md](AUDITOR-SHADOW-RUN-2026-09-29.md)
  (61 alertów, P2 0/25 FP, werdykt (a)); `AUDITOR_ENABLED=true` na prod od 29.09 (decyzja usera). Etap 2
  (MCP read-only + LLM) po 01.11. Plan: `tasks-2026-09-27/`.
- **03.10** (host, bez commitu): Jetson `nvpmodel -m 2` (15W), usunięty obraz `stockpulse-finbert` (2.93 GB).
  **04.10**: odcięcie zasilania → start kontenerów z zegarem 1970 mimo czekania w autostarcie (`restart:
  unless-stopped` podnosi je przed NTP); dane nienaruszone.
- **11.10** `3ca5cbc` przegląd aktualności dokumentacji + [raport statusu](reports/2026-10-11-status-report.md);
  `9417240` autostart krok 3.5: po NTP restart `app`, jeśli `StartedAt` < 2000 (fix incydentu 04.10), health w pętli do 90 s.
  **18.10** `16c2f42` [podsumowanie tygodnia](reports/2026-10-18-weekly-report.md) (2 alerty, 0 dostarczonych).
- **19.10 — „rdzeń+" large-cap (decyzja usera, pierwsza zmiana reguł od 01.09)**: 6 tickerów discovery o mcap ≥ $10B
  (PFE, BSX, COR, ELAN, COO, SMMT) → rdzeń delivery (UPDATE `tickers`: `sector='healthcare'`, `observationOnly=false`,
  nota `rdzeń+`); discovery rejestruje kandydata z mcap ≥ `DISCOVERY_LARGECAP_DELIVERY_MCAP_MLN` (10 000) od razu jako
  delivery (ping 🎯). Podstawa: alerty discovery Form 4 BUY z 7d — large-cap N=9 hit REAL 78% / med +1,0% vs small-cap
  N=29 28% / −5,3% (in-sample). Pre-rejestracja przeglądu 01.02.2027 lub N=10 w KALENDARZU + `VALIDATION_CALENDAR`.
  Rdzeń = 33 tickery.
- **22.10 — teczka „wejście nocne" zamknięta NEGATYWNIE** ([raport](reports/2026-10-22-after-hours-check.md)): Polygon
  minute aggs (sesja rozszerzona) dla 8 zdarzeń gate'u C-suite #2 — gap powstaje natychmiast po filingu (1. print
  mediana +3,4% = gap na open +3,0%), płynność symboliczna (0–739 szt.), REAL 7d przy wejściu na 1. princie −8,2% vs
  obecne −8,1%. Moment wejścia nie jest problemem; bez zmian w regułach.
- **01.11 — werdykt #2: BEZ EDGE → stop gry real (REGUŁY §5)** ([WERDYKT-EDGE-2026-11-01.md](WERDYKT-EDGE-2026-11-01.md)):
  klasa Form 4 BUY bez FUND N=29, hit 62%, med REAL −1.37% (forward ≥01.09: 42% / −5.7%); discovery #2 bez promocji;
  sub-gate C-suite #2 T1 6/10 FAIL 4/5; fix licznika (escapy MarkdownV2 w nazwisku — `csuite-gate.cte.sql`); pre-rejestracja
  werdyktu #3 core+rdzeń+ na 01.02.2027; skrypt `scripts/analysis/werdykt-2026-11-01.py`. Reguły sygnałowe bez zmian.
- **01.11** instrumentacja z werdyktów: capture **XLV** (4 kolumny nullable w `alerts`, snapshot + sloty Price Outcome);
  liczniki `W3` (werdykt #3 core+rdzeń+, progi na NET) i `ME8K` (Material Event po `ruleName`) w `csuite-gate.sh`;
  raport 8h bez wpisu 01.11; REGUŁY §5 dopisek STOP GRY. Zachowanie sygnałowe bez zmian.
- **02.11** decyzja usera po werdykcie #2: **Director-only w discovery wyłączony** — prefilter `ok_director_largecap`
  (rejestracja tylko jako rdzeń+ przy mcap ≥ $10B), Form4Pipeline `SKIP_DISCOVERY_DIRECTOR_ONLY` przed GPT; C-suite T1/T2, APLS, rdzeń bez zmian.
- **05.11** decyzja usera: **bez doładowania API — GPT przez most `claude -p`** (`~/claude-bridge/`, osobne repo, Python stdlib;
  emuluje `POST /v1/messages`, model z żądania, pusty katalog roboczy bez kontekstu projektu). W StockPulse tylko `.env`
  (`ANTHROPIC_BASE_URL`, `ANTHROPIC_TIMEOUT_MS`), kod bez zmian. Luka GPT 27.10–05.11.
- **05.11 — fix wyboru Exhibit 99.1 dla 8-K Item 2.02** (bugfix, kategoria „KORYGOWAĆ" z werdyktu #1): nowy
  `selectExhibit991` (`src/sec-filings/pipelines/exhibit-991-selector.ts`) — progi `ex991` (numer 99.1 w każdym zapisie:
  `ex-991_q…`, `xexx991`, `ex99x1`…) → `ex99` (goły numer) → `fallback` (największy .htm poza wrapperem, `R*.htm`, `*index*`
  i exhibitami z innym numerem; najpierw nazwy earn/relea/result/quarter/_er). Dawny regex gubił press release w **59 z 571**
  8-K w `sec_filings` (wszystkie z Item 2.02 wg `ITEM INFORMATION` w nagłówkach EDGAR): LLY, ELV (każdy kwartał), MOH, AMGN,
  UNH, VRTX, ISRG, HUM, TDOC, GDRX, PFE, BSX, OSCR, HIMS, STX, COO… — GPT dostawał sam wrapper (`SKIP_INVALID_JSON` /
  `gpt_missing_data`; 13 z nich ma alert `gpt_missing_data`/`bullish_no_consensus_data`/`consensus_miss`). Bez backfillu.
  Trigger: LLY 29.10 (filing 4081), [replay 8-K z luki](reports/2026-11-05-replay-8k-gpt.md).
- **07.11 — migracja produkcji Jetson → Raspberry Pi 5** (decyzja usera, weekend): Pi 5 8 GB / NVMe / Debian 12 arm64,
  docelowo Wi-Fi (kabel tylko na migrację). Przerwa ~2 min (10:35:41 stop app na Jetsonie → 10:37:42 healthy na Pi, między cyklami SEC).
  Baza `pg_dump -Fc` → `pg_restore --exit-on-error` (liczby wierszy 9/9 tabel zgodne), Redis `dump.rdb` (5418/5425 kluczy —
  różnica = klucze z TTL), obrazy postgres/redis po digeście z Jetsona, app/frontend zbudowane na Pi. Most GPT + dip-research +
  crontab przeniesione; reguła UFW dla kontenery → most. Jetson zatrzymany jako zapas. Szczegóły: CLAUDE.md „Multi-środowisko".
- **07.11** (host, bez commitu): Uptime Kuma 1.23.16 POZA aplikacją (`~/uptime-kuma/`, panel `:3002`, 11 monitorów,
  alerty botem StockPulse); 08.11 reguła UFW `172.16.0.0/12 → 172.17.0.1:8080/tcp` (monitor pogodynki, zgoda usera).
- **08.11 — backtest horyzontów 30/60/90d** `73f524a` ([raport](BACKTEST-HORYZONT-30-60-90-2026-11.md),
  [teczka](TECZKA-HORYZONT-30-60-90-2026-11-08.md)): healthcare Form 4 BUY, 47 epizodów, 90d mediana NET +4,9 pp vs ETF
  podsektora (7d ≈ 0) → hipoteza do forward-testu, NIE zmiana reguł; backtest Sprint 15 BUY skażony (BUY cudzych emitentów).
  `scripts/backtest/horizon_backtest.py`, rozbudowany `edgar_fetcher.py`. W tym samym commicie: `backup-weekly.sh` pakuje dane
  backtestu (gitignored — zginęły przy migracji Jetson → Pi).
- **08.11 — „sektor czy sygnał"** `b560a04` ([raport](BACKTEST-SEKTOR-VS-SYGNAL-2026-11.md),
  [teczka](TECZKA-SEKTOR-VS-SYGNAL-2026-11-08.md)): semi 8 epizodów BUY w 3,5 roku → insufficient N; kontrola large-cap vs
  swoje ETF ≈ 0 → efekt specyficzny dla HC/small-mid capów, bez rozszerzania na inne sektory. `sector_backtest.py`.
- **08.11** `08515e7` fix CPU% na dashboardzie: próbkowanie `/proc/stat` w tle w stałym oknie 5 s (wcześniej delta między
  zapytaniami HTTP — przy kilku otwartych dashboardach/monitorze okno miało milisekundy i wskaźnik pokazywał szum).
- **08–09.11 — HORYZONT forward** `1d08c80` ([teczka](TECZKA-HORYZONT-FORWARD-2026-11-08.md)): pomiar w przód hipotezy HC 90d
  offline (`horizon_forward.py`, kod zamrożony, sha256 w teczce) — kwartalnie ślepy `status` (tylko N) od 01.02.2027,
  spojrzenie 1 przy N≥20 epizodów z pełnym 63 sesji; przypomnienia 01.02 i 01.05.2027 w `VALIDATION_CALENDAR` (raport 8h).
- **08–09.11 — teczka 13D (aktywiści) ZAMKNIĘTA** `fc42bc2` ([teczka](TECZKA-13D-2026-11-08.md)): klasyfikator 2× niezaliczony
  (runda 2: precyzja 92,5%, czułość 49% < 75%), Faza 0 jako udokumentowane odstępstwo: 14 wchodzalnych kampanii (próg 30),
  MDE 22,8 pp (próg 6) → niewykonalne; zwrotów nie liczono. Kod `schedule13d_*.py` zostaje, dane (~0,5 GB) poza gitem.
- **10.11 — porządki po sesjach 08–09.11**: `backup-weekly.sh` — off-site z 08.11 został POMINIĘTY w całości (bundle 48 MB
  z danymi backtestu > limit 45 MB, razem z bazą); teraz baza + .env + pamięć idą zawsze, a dane backtestu tylko gdy zestaw
  mieści się w limicie (inaczej zostają w lokalnym `backtest-data_*.tar.gz`); błąd `tar` oblewa pakowanie (pipefail).
  Test na sucho (curl podmieniony): bundle 4,8 MB, odszyfrowanie + lista plików OK. Uzupełniony CHANGELOG (wpisy listopadowe
  przeniesione na koniec sekcji) i CLAUDE.md (liczba testów, Uptime Kuma, backup).
- **14.11 — raport 8h → raport tygodniowy** (decyzja usera: „healthchecki co parę godzin" do wyłączenia): `SummarySchedulerService`
  zamiast `setInterval` 8 h + wysyłki 15 s po każdym starcie ma `@Cron('0 18 * * 0', Europe/Warsaw)` i okno 7 dni; start/rebuild
  aplikacji nie wysyła nic. Kalendarz walidacji w raporcie: 14 dni przed terminem / 7 dni po (min. 2 przypomnienia przed, 1 po).
  Od 08.11 wieczorem do 14.11 raport 8h wyszedł 19 razy, z czego 4 razy z jakimkolwiek alertem (logi kontenera).
  [Podsumowanie tygodnia 07–14.11](reports/2026-11-14-weekly-report.md): 4 alerty, 0 dostarczonych; MRNA 06.11 (dostarczony 8-K) REAL −11,4%.
- **25.11 — przegląd FIX-16 shadow #2 + bullish-8K #2** (termin 15.11; [raport](FIX-16-BULLISH-8K-REVIEW-2026-11-25.md)): bez zmian reguł.
  FIX-16: 2/9 `would_uncap` (oba HIMS, kierunek potwierdzony także od ceny 1h) → insufficient N; sama drabinka i tak nie dostarczyłaby
  alertu, bo dispatcher tłumi każdy `isConsensusGap`. Bullish-8K: N=30, hit 43%, signed −0,88% → bez zawężenia; sub-hipoteza
  `bullish_no_consensus_data` zamknięta (N=9, med α −0,6 pp; przy N=10 maksymalnie +1,3). Przegląd #3: 15.03.2027. Znalezione, NIE
  naprawione (decyzja usera): `extractRevenue` łapie prognozę całoroczną (HIMS +329%, UHS +304%), Finnhub przy opóźnionym raporcie
  zwraca poprzedni kwartał (GDRX 24.11). Kod: wpis 15.11 zdjęty z `VALIDATION_CALENDAR` (+15.03.2027), ping „FIX-16 shadow" bez daty 25.08.
- **25.11 — Signal Timeline „źle liczy"** (zgłoszenie usera; 4 błędy widoku, ścieżka decyzyjna nietknięta): (1) widok „wszystkie" pobierał
  sztywno 30 wierszy — 60D i 90D pokazywały to samo (30 zamiast 38/59), a filtr RULE działał już po ucięciu → limit 500 (front + sufit API);
  (2) pasek podsumowania po wybraniu tickera ignorował filtr RULE (ELV + „Form4 BUY": 1 wiersz, a pasek SIGNALS 3 / HIT 33%) → przy
  aktywnym filtrze liczony z widocznych wierszy; (3) `LAG` liczony po filtrze okresu — najstarszy wiersz bez odstępu, AVG GAP zależny od
  okna (ELV 7D „—" przy poprzedniku 27 dni wcześniej) → okno po całej historii tickera, filtr `days` na zewnątrz; (4) `fmtGap` „1d24h" → „2d".
  Bez zmian (do decyzji): pasek wlicza alerty stłumione do SIGNALS / HIT RATE 1D.
- **25.11 — naprawa danych konsensusu dla 8-K Item 2.02** (decyzja usera; ZMIANA WARUNKÓW POMIARU, [raport](FIX-16-BULLISH-8K-REVIEW-2026-11-25.md) §3–§4):
  (1) `extractRevenue` łapał prognozę całoroczną (HIMS: „For the full year 2026, we expect Revenue of $3.13 billion…" → teraz $890,4M; UHS:
  $18,5 mld → $4,638 mld) — pomija kontekst prognozy, okresy inne niż kwartał, zakresy i porównania r/r, przy braku pewnej kwoty `null`;
  (2) EPS z Finnhub pochodził często z POPRZEDNIEGO kwartału (6 z 9 zapisów `fix16_shadow`; HCA/ENSG/TDOC dostały cap `consensus_miss` przy
  faktycznym beacie) — `assessReportedPeriod` (okres >100 dni przed datą filingu albo Alpha Vantage ma już późniejszy zakończony kwartał
  → EPS `null`, szacunek przychodów z kwartału raportowanego); (3) bezpiecznik: zaskoczenie przychodów >+150% odrzucane. Skutek: przy
  nieaktualnym Finnhub bycze 2.02 → `bullish_no_consensus_data`, niedźwiedzie bez capa z cudzego kwartału (mogą być dostarczone).
  Analizy 2.02 dzielić na przed / od 26.11.2026.
- **25.11 — Signal Timeline: trafność 1D / 3D / 7D** (prośba usera): API timeline zwraca `price7d`, `directionCorrect3d/7d`, a podsumowanie
  `hitRate3d/7d` z liczbą ocenionych; w tabeli kolumna 7D i trzy znaczniki HIT (1·3·7), w pasku „HIT 1D / 3D / 7D" w formacie `67% (3)`.
  Mianownik = tylko alerty z wypełnionym slotem. Słownik zaktualizowany.
- **01.12 — przegląd 8-K Material Event GPT przy N=10** ([raport](ME8K-REVIEW-2026-12-01.md), decyzja usera): obserwacja zostaje, reguły bez zmian.
  N=10 zdarzeń hit 70%, ale bycze 3/6 (med REAL −1,4%), niedźwiedzie 4/4 (med REAL +7,6%, wynik niosą SMMT 16.11 i GDRX 23.11). Nowy licznik
  `ME8KB` (strona niedźwiedzia) w `scripts/csuite-gate.sh`; punkt kontrolny N≥10 albo 15.03.2027.
- **01.12 — KYMR / Baker Bros. (alert #2550 z 30.11)**: zakup 4 funduszy w gwarantowanej ofercie publicznej po cenie
  emisyjnej $150.37 poszedł na Telegram jako „Form 4 Insider BUY" z 🎯 mimo stopu gry. Pięć poprawek naraz
  (decyzja usera): (1) parser czyta przypisy i linię własności wiersza — BUY z przypisem o ofercie publicznej
  (`underwritten` / `price to the public` / `registered direct` / `public|follow-on|secondary offering`) → DB only,
  nowy `nonDeliveryReason='offering_participation'` (przed `observation`, bez pinga, bez linii „Akcja", poza korelacją);
  (2) „Udziały po transakcji" = ostatni wiersz per posiadacz, suma między posiadaczami (było: pierwszy wiersz —
  863 586 zamiast 12 813 656); (3) linia transakcji `akcji @ cena (łącznie wartość)` (było `@ wartość łączna`; check
  audytora `PRICE_LABEL_AMBIGUOUS` łapie już tylko stary format); (4) prompt: wielu posiadaczy w jednym filingu to nie
  „split-fill / market impact management"; (5) stop gry w kodzie — `REAL_GAME_STOPPED` (domyślnie `true`) daje
  „⏸ Stop gry real" zamiast 🎯, a 🎯 nigdy dla filera-funduszu (wzorzec nazw jak w werdykcie). Replay nowego parsera
  na 94 historycznych BUY ≥$100K: wartości 0 różnic; jako oferta oznaczone tylko REPL 11.08 i KYMR 30.11.
  „Private placement"/PIPE świadomie poza wzorcem (złapałby dostarczony OSCR 09.04 — CEO kupił od spółki).
  Fixture `test/fixtures/form4/KYMR-0001193125-26-482201.xml`, testy `form4-offering-kymr.spec.ts`. Bez zmian schematu.

## Czerwiec 2026 — Pakiet 1 + Pakiet 2 (edge fixes + discovery)

Kronika: [SESJA-2026-06-09-PAKIET-1.md](SESJA-2026-06-09-PAKIET-1.md),
[SESJA-2026-06-10-PAKIET-2.md](SESJA-2026-06-10-PAKIET-2.md),
[PAKIET-2-DISCOVERY-2026-06-10.md](PAKIET-2-DISCOVERY-2026-06-10.md).
Geneza: [REPORT-2026-06-09-EDGE-ASSESSMENT.md](REPORT-2026-06-09-EDGE-ASSESSMENT.md)
(system netto 0% edge) + [PLAN-EDGE-IMPROVEMENTS-2026-06-09.md](PLAN-EDGE-IMPROVEMENTS-2026-06-09.md).

**Pakiet 1 (09.06, commity `682b13d..09f958e`)** — 7 fixów:
- **P1-00** parser `aff10b5One`: filtr discretionary był no-opem (czytał per-transaction
  tag nieobecny w realnych filingach; prawdziwy znacznik to doc-level `<aff10b5One>`).
  Audyt 1248 filingów: SELL 80% planów ($403M), BUY 0/18. Backfill 752+1246 wierszy
  (10.06). Szczegóły: [AUDIT-10B51-2026-06-09.md](AUDIT-10B51-2026-06-09.md).
- **P1-01** floor priority Director BUY ≥$100K — GPT nie wetuje backtest-backed reguły (PODD Weatherman).
- **P1-02** bullish 8-K gate → observation (delivered bullish 0/4, śr −4.4%); gate na mainItem, R4 beat passthrough.
- **P1-03** PATTERN_THROTTLE INSIDER_PLUS_8K/OPTIONS 2h → 72h.
- **P1-04** FIX-16 shadow mode (asymetryczny cap liczony, NIE wdrożony; review 25.08).
- **P1-05** actionable Telegram (akcja/horyzont/wejście) + snapshot przed dispatch.
- **P1-06** PriceOutcome slot 7d (+xbi7d/ibb7d), hard timeout 7d→11d.

**10.06**: options flow CRON OFF (`03a784e`, odwracalnie — retencja Polygon zweryfikowana);
frontend dogoniony (kolumny 7d/α7d); kalendarz walidacji w raporcie 8h.

**Pakiet 2 (10.06, `1d9b85d`)** — discovery Form 4 sector-wide: kolektor `form4-discovery`
(getcurrent atom co 5 min + daily-index reconciliation 22:40 ET), auto-rejestracja
healthcare/biotech tickerów w observation mode. Weryfikacja adwersarialna 3× block → fix
(dual-row daily-index, transient Finnhub, Harvard hole, stagger cron, cap ET). Pierwsi
odkryci: EYE (10.06), SMMT (12.06, Duggan+Zanganeh $100M).

**15.06**: S20-T06 fix `getEffectiveStartTime` (alerty z okna 00-04 UTC gubiły dzień pomiaru).

## APLS-class expansion (23.05, `687c3d0`; Faza 3 wdrożona 09.06)

6 commercial-stage biotech (URGN/ARDX/MNKD/CRSP strict + AXSM/RCKT stretch) w observation
mode, `sector='biotech_apls'`, BUY-only ≥$500K, boost ×1.2 + strict ×1.1. Backtest 24 mies.:
BUY $500K+ 7d d=+0.75 p=0.041. **Faza 4 review: 09.07.2026** (gate ≥6 BUY, hit ≥60%, alpha ≥+2%).
Szczegóły: [APLS-FAZA-2-RESULTS-2026-05-23.md](APLS-FAZA-2-RESULTS-2026-05-23.md).

## XBI/IBB sector-adjusted alpha (23.05, `7ed4be6/a280dc7/86ead4f`)

6 kolumn xbi/ibb (At/1d/3d, +7d od P1-06) w Alert; `captureAlertSnapshot` helper;
`computeSectorAlpha` (beta=1.0); `/api/alerts/outcomes` zwraca alpha1d/3d/7d. Trigger:
BIIB 14.05 (surowy % miesza alpha z beta sektora). Code review 28.05 (`1a1dccd`):
`directionCorrect` revert na raw + `directionCorrectAlpha` opt-in.
Follow-up: [FOLLOWUP-XBI-ADJUSTMENT.md](FOLLOWUP-XBI-ADJUSTMENT.md).

## Sprint 19 P0 (29.04-11.05, FIX-01..13)

Fixy po HUM/UNH false positives + correlation backdoors + 8-K exhibit. Plan:
[SPRINT-19-BACKLOG.md](SPRINT-19-BACKLOG.md).
- **FIX-01** post-GPT missing-data guard (HUM halucynacja, `1dded97`).
- **FIX-02/02b/02c** pre-LLM Affirms keyword + conviction floor + hardcoded `true`→`false` + limit 8k→50k.
- **FIX-03/03b** observation skip przed GPT (Form4/8k + OptionsFlow correlation).
- **FIX-04** options-flow cycle budget 6h + cap 50 contracts/ticker.
- **FIX-05** direction conflict guard (UNH 3× false positive CRITICAL).
- **FIX-07** Form4 sell_no_edge correlation backdoor (GILD).
- **FIX-10/10b** fetch Exhibit 99.1 dla Item 2.02 + extractItemText boundary bug (MRNA).
- **FIX-12** pre-LLM analyst consensus injection + post-GPT consensus gap guard (PODD).
- **FIX-13 Faza 1** Alpha Vantage period match + anomaly guard WARN-only + cross-source diff log.

## Sprint 18 (23.04, TASK-01..12 + FOLLOW-1..8)

- **TASK-01** AlertDispatcherService (centralny dispatch, ~200 LoC dedup z 5 pipeline'ów).
- **TASK-02** SKIP_NON_ROLE_SELL hard skip (ASX case).
- **TASK-03** multi-transaction Form 4 aggregation.
- **TASK-04** correlation pattern dedup (content-hash, HPE cascade).
- **TASK-05** observation visual distinction (frontend PriorityChip).
- **TASK-06** PDUFA parser observability (PARSER_EMPTY warn).
- **TASK-09** INSIDER_CLUSTER BUY disabled (V5 cluster vs solo p>0.37).
- **TASK-10** C-suite regex unification (role-only whitelist).
- **FOLLOW-8** drop orphan tables `sentiment_scores`/`ai_pipeline_logs`.

## Sprint 16/16b/17 (06-22.04)

- **Sprint 16 P0** (`c2d8ae9..7fe870b`): multi-owner parser, baseline winsorize, NYSE holidays,
  AlertDeliveryGate shared limit. Audyt: [STOCKPULSE-AUDIT-2026-04-16.md](STOCKPULSE-AUDIT-2026-04-16.md).
- **Sprint 16b** (17.04): C-suite whitelist explicit, C-suite SELL → observation (V4 d=-0.002),
  Options Flow timeout 30s.
- **Sprint 17 P1 V5 backtest** (18.04, `f69cfa8`): Director BUY boost ×1.15, H6 control group fix,
  H1 cluster vs solo BUY. Wyniki: healthcare SELL zero edge, control SELL d=+0.10 30d ✓✓✓,
  cluster vs solo BUY p>0.37. Ściąga: [STOCKPULSE-CHEATSHEET-2026-04-17.md](STOCKPULSE-CHEATSHEET-2026-04-17.md).
- **Scheduler consolidation** (22.04): timeZone UTC w @Cron, every:ms → cron pattern,
  5-min stagger (:00 price-outcome, :05/:35 sec-edgar, :15 pdufa).
- **FinBERT cleanup** (22.04, ~2400 LoC): usunięty sidecar + sentiment pipeline + 6 reguł
  sentymentowych. Sprint 15 backtest potwierdził zero edge na sentymencie.

## Sprint 11-15 (03-06.04) — przebudowa na edge

- **Sprint 11**: wyłączenie szumu (StockTwits 0% edge, Finnhub news HFT lag), focus insider pipeline.
- **Sprint 12**: migracja Azure OpenAI gpt-4o-mini → Anthropic Claude Sonnet (bezpośrednio z NestJS).
- **Sprint 15**: backtest 3 lat SEC EDGAR (43 946 tx, 61 tickerów). **insider BUY jedyny silny edge**
  (d=0.43, p<0.001). Reguła Form 4 Insider BUY (C-suite ×1.3, healthcare ×1.2). Director SELL = anty-sygnał.
- **Sprint 16/17**: Semi Supply Chain (14 tickerów observation mode), kolumny `sector`/`observationOnly`/`nonDeliveryReason`.

---

*Faza 0-2 + Sprint 4-10: wcześniejsza historia w `git log` i `doc/reports/`.*
