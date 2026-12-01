# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

**Dokumentacja i komentarze w tym projekcie piszemy po polsku.**

> Ten plik = **„jak system działa teraz"**. Historia „jak doszliśmy" (sprinty, FIX-XX,
> TASK-XX, commit-by-commit): [doc/CHANGELOG.md](doc/CHANGELOG.md) + `git log` + pliki `doc/SESJA-*`.

## Stan obecny (listopad 2026) — WERDYKT #2: BEZ EDGE → stop gry real; system = pomiar bez kapitału

Po **Pakiecie 1 + 2** (czerwiec; [CHANGELOG](doc/CHANGELOG.md)) system był w pomiarze. **Werdykt #1 (01.09): edge NIE
wykazany (insufficient N)**; sub-gate C-suite #1 (23.09) bez promocji (gap na otwarciu +7%). **Werdykt #2 (01.11.2026,
[WERDYKT-EDGE-2026-11-01.md](doc/WERDYKT-EDGE-2026-11-01.md)): kryterium „bez edge" SPEŁNIONE** — klasa Form 4 BUY bez FUND
N=29 zdarzeń, hit 62%, **mediana REAL −1.37% ≤ −1%**; forward ≥01.09 hit 42%, med REAL −5.7%. **REGUŁY §5 → stop gry real od
01.11.2026** (0 🎯 od PODD 24.08 i tak). Jedyny dodatni segment: core+rdzeń+ (8 zdarzeń, hit 88%, med REAL +0.69, N<20) →
**werdykt #3 01.02.2027** (KALENDARZ: N≥10 forward, hit ≥60%, med+śr REAL >0, ≥50% wchodzalnych → zdjęcie stopu; N<5 → sunset gry).
Decyzja 02.11: **Director-only w discovery WYŁĄCZONY** (wyjątek: rdzeń+ ≥$10B). Otwarte decyzje usera: pomiar vs sunset, agenci etap 2 (rekomendacja: odłożyć). **07.11: migracja prod Jetson → Raspberry Pi 5 WYKONANA.**
**08.11: backtest horyzontów 30/60/90d ([raport](doc/BACKTEST-HORYZONT-30-60-90-2026-11.md)) — test główny POZYTYWNY** (healthcare BUY, 47 epizodów, 90d mediana NET +4,9 pp vs ETF podsektora, 7d ≈ 0 jak na produkcji) → hipoteza do forward-testu, NIE zmiana reguł; przy okazji wyszło, że backtest Sprint 15 był skażony (BUY cudzych emitentów, np. GILD→Arcus, BAC→fundusze). **08.11: „sektor czy sygnał" ([raport](doc/BACKTEST-SEKTOR-VS-SYGNAL-2026-11.md))** — semi: 8 epizodów BUY w 3,5 roku → insufficient N (nierozstrzygalne z danych); kontrola large-cap vs swoje ETF ≈ 0 (D vs HC −14 pp, bez HIMS/OSCR p 0,11) → efekt wygląda na specyficzny dla HC/small-mid capów, bez rozszerzania na inne sektory; naprawa obserwacji semi w pipeline odrzucona (forward = ponowny backtest offline). **08.11: HORYZONT forward ([teczka](doc/TECZKA-HORYZONT-FORWARD-2026-11-08.md))** — pomiar w przód hipotezy HC 90d offline (`scripts/backtest/horizon_forward.py`, kod zamrożony): kwartalnie ślepy `status` (tylko N), spojrzenie 1 przy N≥20 epizodów z pełnym 63 sesji (~połowa 2028), α 0,025/spojrzenie; nie wpływa na werdykt #3. **08–09.11: teczka 13D (aktywiści) ZAMKNIĘTA** ([teczka](doc/TECZKA-13D-2026-11-08.md)) — klasyfikator 2× niezaliczony, Faza 0: 14 wchodzalnych kampanii w ~20 mies., MDE 22,8 pp → niewykonalne; zwrotów nie liczono. **05.11: GPT przywrócony przez most `claude -p`** (`~/claude-bridge/`, decyzja usera — bez doładowania API; luka 27.10–05.11).

**Stan 19.10**: ostatnie 30 dni = 10 alertów, **0 dostarczonych** (ostatni dostarczony PODD 24.08). Sub-gate
C-suite #2 (zdarzenia ≥02.09): T1 N=5/10, T2 N=2/10 — oba poniżej progów REAL (`logs/csuite-gate.log`).
Agent-audytor działa od 29.09 (65 alertów, 0 false positives; [raport](doc/AUDITOR-SHADOW-RUN-2026-09-29.md)).
**„Rdzeń+" od 19.10.2026 (decyzja usera)**: 6 large-capów z discovery (PFE, BSX, COR, ELAN, COO, SMMT; mcap ≥ $10B)
przeniesione do rdzenia (delivery), a discovery auto-rejestruje kolejne large-capy od razu jako delivery
(`DISCOVERY_LARGECAP_DELIVERY_MCAP_MLN`). Hipoteza in-sample (N=9: hit REAL 78%, med REAL +1,0% vs small-cap 28% / −5,3%);
przegląd wiążący **01.02.2027 lub N=10** ([KALENDARZ](doc/KALENDARZ-WALIDACJI-2026.md)).

Kalendarz decyzyjny ([KALENDARZ](doc/KALENDARZ-WALIDACJI-2026.md), przypominany w raporcie tygodniowym na Telegramie — niedziela 18:00 PL):

| Data | Przegląd |
|---|---|
| **01.02.2027** (lub N=10) | **Werdykt #3 core+rdzeń+** (N≥10 forward od 01.11, hit ≥60%, med+śr REAL >0, ≥50% wchodzalnych → zdjęcie stopu gry; N<5 → sunset gry) + przegląd rdzeń+ large-cap; sub-gate C-suite #2 trwa równolegle (T1 6/10 FAIL 4/5) |
| 15.03.2027 | FIX-16 shadow #3 + bullish-8K #3 (po Q4; N≥3 `would_uncap`; wyjątek `ma` N≥3; beaty >+100% N≥3) + 8-K Material Event strona niedźwiedzia (licznik `ME8KB`, wcześniej przy N≥10) |

Wykonane przeglądy (wszystkie bez zmiany reguł sygnałowych): APLS Faza 4 10.07 (insufficient data), discovery 27.07
(bez promocji), FIX-16 25.08 (1/6), werdykt #1 01.09, bullish-8K 07.09 (bez zawężenia), C-suite 23.09, audytor 29.09
(werdykt (a)), **werdykt #2 + discovery #2 01.11 (BEZ EDGE → stop gry; discovery bez promocji)**, FIX-16 #2 + bullish-8K #2
25.11 ([raport](doc/FIX-16-BULLISH-8K-REVIEW-2026-11-25.md): FIX-16 2/9 `would_uncap` — insufficient N; bullish N=30 hit 43% → bez
zawężenia; sub-hip. `bullish_no_consensus_data` zamknięta; znalezione 2 błędy danych konsensusu — `extractRevenue` brał prognozę
całoroczną, a EPS z Finnhub pochodził często z poprzedniego kwartału (6 z 9 zapisów shadow) — **naprawione 25.11, decyzja usera;
analizy 8-K Item 2.02 dziel na przed / od 26.11.2026**), **8-K Material Event GPT przy N=10 01.12 ([raport](doc/ME8K-REVIEW-2026-12-01.md): obserwacja zostaje — bycze 3/6, niedźwiedzie 4/4 przy N=4)**. Wiążące definicje metryk
pre-zarejestrowane 02.07 w KALENDARZU. Narzędzie werdyktu: `scripts/analysis/werdykt-2026-11-01.py <katalog z CSV>`.

## Opis projektu

StockPulse wykrywa edge na rynku akcji healthcare z alertami Telegram. Monitoruje insiderów
(SEC EDGAR Form 4), zdarzenia korporacyjne (8-K), daty FDA (PDUFA.bio). Koreluje sygnały
(insider×8-K) i alertuje tylko przy realnym edge. Działa end-to-end w kontenerach Docker
na serwerze produkcyjnym (**Raspberry Pi 5 od 07.11.2026**, wcześniej Jetson Orin NX; autostart z git pull) + laptop dev.

## Komendy (Makefile — autodetekcja środowiska jetson/gpu/cpu)

```bash
make up / down / rebuild      # start / stop / rebuild po zmianach
make rebuild-app              # rebuild tylko backendu NestJS (po commicie kodu na prod)
make status / logs            # status kontenerów + health / logi (follow)
make log S=app                # logi konkretnego serwisu
make seed                     # seed bazy (tickery + reguły)
make backup / restore         # backup do backups/ / restore z najnowszego
make shell-app / shell-db     # shell do kontenera / psql
```

Dev (WSL): `wsl -d Ubuntu bash -c "cd /home/n1copl/stockPulse && docker compose up -d"`
Prod (Pi 5 / Jetson, aarch64): `docker compose -f docker-compose.yml -f docker-compose.jetson.yml up -d`
Weryfikacja: `curl http://localhost:3000/api/health` (+`/health/stats`). Testy: `npx jest test/unit` (921 w 48 suitach, stan 01.12.2026), `npx tsc --noEmit`, `npm run lint` (0 nowych); backtest: `scripts/backtest/.venv/bin/pytest -q` (200). Na Pi brak `node_modules` na hoście — jest/tsc: `docker exec stockpulse-app npx jest test/unit`.

## Setup

1. `cp .env.example .env` i uzupełnij klucze API
2. `make up` (autodetekcja środowiska) → `make seed` → dashboard `http://localhost:3001`

## Architektura

End-to-end w 6 kontenerach Docker (app, frontend, postgres+TimescaleDB, redis, pgadmin — pgadmin off na Jetsonie).

### 1. Kolektory

- **SEC EDGAR** core — Form 4 + 8-K dla tickerów z uniwersum. CRON `5,35 * * * *` UTC (co 30 min).
  Eventy `NEW_INSIDER_TRADE` / `NEW_FILING`. Rate limit 200ms/ticker (~4-5 req/s vs limit 10).
- **Form4 Discovery** (Pakiet 2) — event-driven screening WSZYSTKICH Form 4 z rynku
  (`src/collectors/form4-discovery/`). Poll atom getcurrent co 5 min (`2-57/5 6-22 ET pn-pt`,
  stagger +2 min vs core :05/:35) + nightly reconciliation daily-index 22:40 ET. Pre-filter:
  SIC healthcare/biotech → discretionary BUY C-suite **≥$100K** (tier-2 od 01.09, `ok_csuite_t2`) /
  Director ≥$500K (role-only) **tylko przy mcap ≥ $10B (rdzeń+) — od 02.11.2026 Director-only nie rejestruje
  small/mid-capów** (`ok_director_largecap`, werdykt #2) → mcap ≥$250M + ADV ≥$1M → auto-rejestracja
  `sector='healthcare_discovery'`, observation mode; **od 19.10 mcap ≥ $10B → `sector='healthcare'`,
  `observationOnly=false` (rdzeń+, delivery, ping 🎯)**. Sub-gate C-suite: `scripts/csuite-gate.sh` (T1/T2 + od 01.11 liczniki `W3` werdyktu #3, `ME8K` 8-K Material Event i od 01.12 `ME8KB` — jego strona niedźwiedzia, `logs/csuite-gate.log`).
- **PDUFA.bio** — **WYŁĄCZONY 21.06** (c65a7cb): upstream przepisany na client-side render →
  HTTP 404 dla scrapera. Dane `pdufa_catalysts` nieodświeżane od 19.06 (ostatnia przyszła
  data: VERA 07.07 — potem sekcja PDUFA w raporcie pusta). Decyzja do podjęcia:
  nowy parser (headless/API) albo sunset.
- **WYŁĄCZONE**: Options Flow (CRON off 10.06 — 6h zombie cycle/dzień, noga korelacyjna
  redundantna; kod/dane/API zostają, odwracalne. Scoring uśpiony, przy re-enable pamiętaj:
  **spike ratio >1000 → suspicious, conviction ×0.5** anomalia Polygona; PDUFA boost ×1.3 gdy
  event <30d; standalone options alert TYLKO z `pdufaBoosted=true`), StockTwits (0% edge),
  Finnhub news (HFT lag), sentiment pipeline (usunięty 22.04 z FinBERT sidecarem). Finnhub
  `/quote` zachowany dla Price Outcome.

### 2. Pipeline'y AI (Anthropic Claude Sonnet, bezpośrednio z NestJS)

- **Form4Pipeline** (`src/sec-filings/pipelines/form4.pipeline.ts`) — decision tree (~9 kroków,
  udokumentowany inline): plan 10b5-1 → skip; pure Director SELL → `SKIP_DIRECTOR_SELL`;
  non-role SELL → `SKIP_NON_ROLE_SELL`; observation ticker → skip PRZED GPT (wyjątek:
  `biotech_apls` + `healthcare_discovery` przechodzą przez GPT, BUY-only ≥$500K, dispatch
  DB-only observation, storeSignal skip na sektorze; `semi_supply_chain` = skip PRZED GPT
  **bez wiersza w alerts** — ta kohorta nie gromadzi danych obserwacyjnych); KAŻDY SELL
  (w tym C-suite) → `sell_no_edge`; **discovery Director-only BUY → `SKIP_DISCOVERY_DIRECTOR_ONLY` PRZED GPT
  (od 02.11.2026, werdykt #2 — bez wiersza w alerts; role mieszane „Director, CEO" = C-suite)**; **BUY kupiony w ofercie
  publicznej (przypis Form 4: underwritten / price to the public / registered direct / public offering) → DB only
  `offering_participation` (od 01.12.2026, KYMR/Baker Bros.; „private placement" świadomie NIE — OSCR 09.04)**;
  znacznik 🎯 tylko gdy `REAL_GAME_STOPPED=false` i filer nie jest funduszem — przy stopie gry (domyślnie) linia „⏸ Stop gry real" (enum `csuite_sell_no_edge` jest martwy — flaga
  `isCsuiteSellObservation` w dispatcherze nie ma settera; audyt 02.07).
  **BUY boosty** (backtest-backed): C-suite ×1.3 / Director ×1.15, healthcare/apls/discovery ×1.2,
  apls strict ×1.1. Floor priority MEDIUM dla Director BUY ≥$100K (GPT nie wetuje). Multi-tx
  aggregation (TASK-03; grupa wielu posiadaczy — np. fundusze jednego doradcy — ma `holderCount`>1, a „Udziały po
  transakcji" to suma posiadaczy). `sell_no_edge` → SKIP storeSignal (correlation backdoor FIX-07).
- **Form8kPipeline** — GPT per-Item (1.01/2.02/5.02/other). Item 1.03 Bankruptcy → CRITICAL bez GPT.
  Item 2.02: fetch Exhibit 99.1 (wybór pliku `selectExhibit991`: numer 99.1 → goły ex99 → fallback największy press-release-podobny .htm poza wrapperem; fix 05.11.2026) + doklejenie PO `extractItemText` (FIX-10b boundary), consensus
  injection + gap guard (FIX-12; **od 25.11.2026**: `assessReportedPeriod` — gdy okres Finnhub to nie kwartał raportowany, EPS = brak danych
  i szacunek przychodów z kwartału raportowanego wg Alpha Vantage; zaskoczenie przychodów >+150% odrzucane; `extractRevenue` zwraca przychód kwartału albo `null`), missing-data guard (FIX-01), FIX-16 shadow, **bullish gate**
  (P1-02: bullish poza udokumentowanym beatem 2.02-R4 → observation), **material-event obs**
  (werdykt 01.09: reguła `8-K Material Event GPT` 1/7 hit → oba kierunki DB-only
  `material_event_obs`, bez pinga; 2.02/5.02/bankruptcy nietknięte). Limit tekstu `MAX_TEXT_LENGTH`=50k,
  daily cap **20 GPT/ticker/dzień** (`DailyCapService`).
- **CorrelationService** — 3 wzorce z oknami (audyt 02.07: wszystkie de facto MARTWE —
  cisza korelacji to artefakt architektury, nie throttle): INSIDER_CLUSTER strukturalnie
  martwy (BUY disabled TASK-09, a SELL nie zasila Redis od FIX-07 — detektor nigdy nie ma
  2 sygnałów); INSIDER_PLUS_8K ~martwy (okno **24h** liczone po czasie INGESTII w storeSignal,
  a mediana latencji Form 4 = 69h); INSIDER_PLUS_OPTIONS martwy po options off (**120h/5d**).
  Redis Sorted Sets, progi `MIN_CONVICTION=0.05` / `MIN_CORRELATED_CONVICTION=0.20`.
  `detectDirectionConflict` (FIX-05). PATTERN_THROTTLE 72h dla 8K/OPTIONS.
- **AlertDispatcherService** (`src/alerts/alert-dispatcher.service.ts`) — centralny dispatch,
  `@Logged('alerts')`. **Priority order suppression**: offering_participation > observation > gpt_missing_data >
  consensus_* > bullish_8k > direction_conflict > sell_no_edge > csuite_sell_no_edge >
  cluster_sell_no_edge > silent_rule > daily_limit. AlertDeliveryGate: **5 alertów/symbol/dzień**
  (`MAX_TELEGRAM_ALERTS_PER_SYMBOL_PER_DAY`), `bypassDailyLimit` dla bankruptcy + options.
  Ping Telegram dla `observation` (krótka notka, alert zostaje DB-only).
- **Price Outcome Tracker** (`src/price-outcome/`) — `priceAtAlert` PRZED dispatch (cena wejścia
  w Telegramie). CRON co 1h, sloty `price1h/4h/1d/3d/7d` + XBI/IBB benchmark (sector-adjusted alpha,
  beta=1.0); **od 01.11.2026 także XLV** (`xlvAtAlert`/`xlv1d/3d/7d` — benchmark healthcare spoza biotechu, tylko dla nowych alertów). Hard timeout 11d. Sloty liczone od otwarcia NYSE (`getEffectiveStartTime` — alerty
  pre-market/nocne kotwiczone na 9:30 ET; S20-T06 fix dla okna 00-04 UTC).
- **Agent-audytor (shadow-mode, od 29.09.2026)** — `src/agents/`: `AgentOrchestratorService` CRON `*/15`
  UTC skanuje `alerts` bez markera `_AUDITED` (30d, `priceOutcomeDone`), buduje kontekst (filing wg reguły,
  insider_trades 14d / `collectedAt` 3h) i przepuszcza przez 13 czystych checków (`auditor/checks.ts`:
  PRICE_FROZEN, ENTRY_GAP_UNENTERABLE, POST_CLOSE_8K_ENTRY_PRICE, TRANSACTION_TYPE_MISMATCH, ESCAPE_MISSING…).
  **Jedyny zapis: tabela `agent_findings`** (varchar zamiast enumów, bez FK, unique `(alertId, checkId)`).
  `AUDITOR_ENABLED=false` domyślnie (CRON loguje „disabled"); **na prod `true` od 29.09.2026** (decyzja usera).
  Ręczny przebieg: `docker exec stockpulse-app node dist/agents/cli/auditor-shadow-run.js --limit 30`. Zero Telegrama, zero LLM (etap 2 — MCP + LLM — po 01.11).
  Ścieżka decyzyjna nietykalna: bug znaleziony przez audyt = raport, nie fix. Plan: `tasks-2026-09-27/`,
  raport #1: [doc/AUDITOR-SHADOW-RUN-2026-09-29.md](doc/AUDITOR-SHADOW-RUN-2026-09-29.md).
- **Tier 1 observability**: `system_logs` z `trace_id`/`level`/`ticker`/`decision_reason`.
  `@Logged()` + `extractLogMeta()`. Tiered cleanup (debug 2d / info 7d / warn+error 30d) 03:00 UTC.

### 3. Dane i dostarczanie

- **PostgreSQL** 13 entities: `alerts` (price outcome 1h-7d + xbi/ibb + `archived` + `nonDeliveryReason`),
  `insider_trades`, `sec_filings` (`gptAnalysis` JSONB), `tickers` (`sector`/`observationOnly`/`isActive`),
  `system_logs` (5 kolumn Tier 1), `options_flow`, `agent_findings` (od 29.09). **Redis**: BullMQ + Sorted Sets (korelacje) +
  namespace `disc:` (discovery seen/sic-cache). TypeORM `synchronize: true`.
- **Dashboard React** (MUI 5) na :3001 — Tabs: Dashboard / Signal Timeline / System Logs / Słownik.
  PriceOutcomePanel z kolumnami +7d/α7d. Signal Timeline: trafność 1D/3D/7D (pasek + znaczniki w wierszu), widok „wszystkie" bez ucinania (limit 500). Observation alerty przytłumione (`PriorityChip` outlined).
  **REST API ~31 endpointów** na :3000 (3 za `ApiTokenGuard`). Alerty Telegram po polsku.
- **Raport tygodniowy** (SummaryScheduler, `@Cron` niedziela 18:00 PL, okno 7 dni; **od 14.11.2026 zamiast raportu 8h** —
  decyzja usera, 3 wiadomości dziennie z „0 alertów" działały jak healthcheck): breakdown alertów + `nonDeliveryReason` PL +
  „🔭 Nowe obserwacje" + „📅 Kalendarz walidacji" (od 14 dni przed terminem do 7 dni po). Start/rebuild aplikacji NIE wysyła raportu.
  Stan zdrowia pilnuje Uptime Kuma (alert tylko przy zmianie statusu).

### Stack

NestJS 10 / TypeORM / BullMQ / Node 20 / TS 5.x; React 18 / Vite 4 / MUI 5; Anthropic Claude
Sonnet (`@anthropic-ai/sdk`); Docker Compose, PostgreSQL 16 + TimescaleDB, Redis 7.

### Porty

NestJS API `:3000` · Frontend `:3001` · pgAdmin `:5050` · PostgreSQL `:5432` · Redis `:6379`

### Monitorowane sektory

- **Healthcare** (core, delivery): [doc/stockpulse-healthcare-universe.json](doc/stockpulse-healthcare-universe.json) — **33 aktywne tickery** = 27 zwalidowanych (28 ze Sprint 15 minus **SEM i WBA usunięte 01.09.2026**: delisting — brak w rejestrze SEC, Finnhub c=0; kopia wierszy `backups/tickers_SEM_WBA_deleted_20260901.json`) + **6 rdzeń+ od 19.10.2026** (PFE BSX COR ELAN COO SMMT — promocja z discovery, `notes LIKE '%rdzeń+%'`, NIE w backteście Sprint 15; w analizach werdyktu #2 wydzielaj je po liście/nocie). Kolejne large-capy (mcap ≥ $10B) dochodzą automatycznie z discovery. PUŁAPKA: w tabeli `tickers` jest też 8 wierszy `sector='healthcare'` z `isActive=false` (ALHC, CERT, CVS, CYH, DVA, GSK, HCAT, VEEV — seed z lutego 2026 sprzed walidacji); kolektor czyta tylko `isActive=true`, więc w analizach filtruj po `isActive`. Guard `getQuote` odrzuca notowania starsze niż 7 dni.
- **biotech_apls** (observation): 6 tickerów (URGN/ARDX/MNKD/CRSP/AXSM/RCKT), [doc/stockpulse-biotech-apls.json](doc/stockpulse-biotech-apls.json).
- **semi_supply_chain** (observation): 14 tickerów, [doc/stockpulse-semi-supply-chain.json](doc/stockpulse-semi-supply-chain.json).
- **healthcare_discovery** (observation, auto-rejestracja Pakiet 2): rośnie z rynku (24 tickery na 19.10: EYE, INBX, KOD...); large-capy ≥ $10B omijają obserwację (rdzeń+).

## Ważne konwencje danych (PUŁAPKI — czytaj przed pisaniem kodu)

- **insider_trades.transactionType**: pełne słowa (`SELL`, `BUY`, `EXERCISE`, `TAX`, `GRANT`, `GIFT`, `OTHER`), NIE kody SEC (`P`, `S`). Zawsze filtruj po pełnych słowach. (`GIFT` pierwszy raz 03.07.2026 — MU.)
- **insider_trades.is10b51Plan**: `true` = plan (szum, skip), `false` = discretionary (sygnał). Źródło prawdy: **doc-level `<aff10b5One>`** w XML (NIE per-transaction tag — ten nie występuje w realnych filingach; fix P1-00 09.06).
- **C-suite detection** (`isCsuiteRole`): whitelist CEO/CFO/COO/CTO/CMO/CSO/CLO/CIO + President/Chairman/EVP — **role-only WSZĘDZIE**; parametr `name` usunięty 02.07.2026 („Harvard hole": entity z „President"/„CSO" w nazwie matchowało wzorce; ścieżka boost BUY miała tę dziurę do 02.07 — starsze alerty mogą nosić skażony priorytet, atrybucję ról w analizach licz z `insider_trades.insiderRole`).
- **priceAtAlert**: zapisywany dla WSZYSTKICH alertów, **PRZED dispatch** (cena wejścia w Telegramie).
- **tickers.sector**: `healthcare` / `biotech_apls` / `healthcare_discovery` / `semi_supply_chain`. Healthcare-class → boost ×1.2.
- **tickers.observationOnly**: `true` = alert do DB, NIE na Telegram. Gate w Form4/Form8k/AlertEvaluator/Correlation. WYJĄTEK: `semi_supply_chain` skipowany PRZED GPT bez wiersza w alerts — obserwacja bez danych (apls/discovery mają alerty DB-only).
- **alerts.nonDeliveryReason**: `observation` / `gpt_missing_data` / `consensus_*` / `bullish_8k_no_edge` / `bullish_no_consensus_data` / `material_event_obs` (od 01.09) / `offering_participation` (od 01.12 — Form 4 BUY w ofercie publicznej) / `direction_conflict` / `sell_no_edge` / `csuite_sell_no_edge` (martwy — nigdy nie występuje, patrz Form4Pipeline) / `cluster_sell_no_edge` / `daily_limit` / `telegram_failed` / `null`. Krytyczne dla forward analysis. PUŁAPKA: priorytet suppression maskuje powody — byczy 8-K z missing-data ląduje w `gpt_missing_data`, nie `bullish_*`; w analizach gate'ów filtruj też po `alertDirection`.
- **Sektorowa alpha**: surowy priceChange miesza edge alertu z beta biotechu — uczciwa metryka to `xbiAlpha`/`ibbAlpha` (vs XBI, fallback IBB).
- **Pomiar outcome na 7d** (nie 3d) — backtest pokazuje edge na 7d, 3d zaniża.
- **`strict: true` w tsconfig (od 27.09.2026)**: pola encji mają `!` (TypeORM hydruje — NIE dawać wartości domyślnych, zmieniłyby INSERT-y przy synchronize); `catch (err)` = `unknown` → używać `errMsg(err)` / `errCode(err)` z `src/common/utils/error-message.util.ts`, nie `err.message`.
- **TypeORM `synchronize:true` + zmiana długości kolumny = CRASH-LOOP** (incydent 27.07.2026, 676 restartów): schema sync robi DROP+ADD NOT NULL zamiast `ALTER TYPE` i pada na niepustej tabeli (transakcja rollbackuje → pętla). Przy zmianie typu/długości kolumny encji: NAJPIERW ręczny `ALTER TABLE ... ALTER COLUMN ... TYPE ...` na prod, POTEM deploy kodu.

## Multi-środowisko: PROD = Raspberry Pi 5 (od 07.11.2026), Jetson = zapas

**Produkcja od 07.11.2026: Raspberry Pi 5 8 GB**, Debian 12 arm64, NVMe 500 GB, **sieć: Wi-Fi ze stałym adresem**
(kabel eth0 tylko tymczasowo na czas migracji; adresy w pamięci Claude'a, nie w repo). Od 07.11 profil NetworkManagera
`tplink-5g` (wzmacniacz 5 GHz, priorytet 10, ~15 MB/s) z tym samym stałym adresem; dawny profil `preconfigured`
(2,4 GHz, ~50–100 KB/s) zostaje jako zapas (priorytet 0). Powrót: `sudo nmcli c up preconfigured`. User `n1copl`, te same ścieżki `/home/n1copl/...`.
Na malinie działają też PRYWATNE usługi usera (m.in. kontener `weather-station`, porty 80/8080–8082) — **nie ruszać
sieci, silnika Dockera, UFW (poza regułą niżej) ani tych usług**. Docker 20.10 z Debiana + plugin
`docker compose` v2.24.5 (`/usr/local/lib/docker/cli-plugins/`). Repo sklonowane po **HTTPS** (publiczne — `git pull`
bez klucza; push tylko z maszyny dev). Makefile: `aarch64` → wariant `jetson` (pgAdmin off, bind /proc,/sys) — pasuje też na Pi.
**Firewall UFW (default deny IN)** — reguła `172.16.0.0/12 → 172.17.0.1:8787/tcp` (kontenery → claude-bridge), bez niej
GPT pada timeoutem. Claude Code na Pi: `~/.local/bin/claude` (crontab ustawia `BRIDGE_CLAUDE_BIN`/`DIP_CLAUDE_BIN`).
Pi 5 ma RTC (bez baterii nie trzyma czasu po odcięciu zasilania — autostart i tak czeka na NTP, krok 3.5 zostaje).

**Jetson Orin NX (prod do 07.11.2026)** — zatrzymany jako zapas: kontenery `stop` (wolumeny z danymi na 07.11 10:36 zostają),
crontab zdjęty (kopia `backups/migracja-2026-11-07/crontab-jetson.txt`). Powrót = `crontab <kopia>` + `make up` (dane sprzed migracji!).
PUŁAPKA Jetsona: brak RTC → zegar 1970 po odcięciu zasilania.

Kod wspólny (git), `.env` osobny per maszyna (gitignored). Dev → `git push` → **na Pi: `git pull` + `make rebuild-app`**
(commit ≠ produkcja; autostart @reboot robi pull + `make up`). Transfer bazy: `make backup` + scp + `make restore`
(migracja 07.11: `pg_restore --exit-on-error` + `dump.rdb` Redisa wgrany przed pierwszym startem; obrazy postgres/redis przypięte
digestem do wersji z Jetsona). Pełny setup Jetsona (historyczny): [doc/JETSON-SETUP.md](doc/JETSON-SETUP.md).

## Zmienne środowiskowe

Patrz `.env.example` (gitignored). Główne:
- **Anthropic**: `ANTHROPIC_API_KEY` (wymagany), `ANTHROPIC_MODEL` (domyślnie `claude-sonnet-4-6`), `ANTHROPIC_TIMEOUT_MS`.
  **Od 05.11.2026 (decyzja usera) bez kredytów API — GPT idzie przez most `claude -p`** (`~/claude-bridge/`, poza aplikacją):
  `ANTHROPIC_BASE_URL=http://172.17.0.1:8787` + `ANTHROPIC_TIMEOUT_MS=240000` w `.env`; most (cron watchdog `*/5`) emuluje
  `POST /v1/messages` i woła `claude -p --model <ANTHROPIC_MODEL>`. Kod aplikacji bez zmian; powrót do API = usunąć te 2 linie.
- **SEC EDGAR**: `SEC_USER_AGENT` (email, bez klucza, 10 req/s).
- **Finnhub**: klucz API (free 60 req/min) — `/quote` price outcome + discovery mcap/ADV.
- **Alpha Vantage**: `ALPHA_VANTAGE_API_KEY` (free 25/dzień — consensus FIX-12), `CONSENSUS_TIMEOUT_MS`.
- **Polygon.io**: `POLYGON_API_KEY` (options collector — CRON off, klucz dla ewentualnego re-enable).
- **Gra real**: `REAL_GAME_STOPPED` (domyślnie `true` = stop gry po werdykcie #2; `false` przywraca 🎯 — decyzja usera).
- **Telegram**: token bota + chat ID. **Admin API**: `ADMIN_API_TOKEN` (3 endpointy system-logs).
- **Bazy**: PostgreSQL + Redis (opcjonalny `REDIS_PASSWORD`).

## Dokumentacja szczegółowa

- **Historia zmian**: [doc/CHANGELOG.md](doc/CHANGELOG.md)
- **Status i plan**: [doc/PROGRESS-STATUS.md](doc/PROGRESS-STATUS.md) · **Struktura plików**: [doc/schematy.md](doc/schematy.md)
- **Plan edge + walidacja**: [doc/PLAN-EDGE-IMPROVEMENTS-2026-06-09.md](doc/PLAN-EDGE-IMPROVEMENTS-2026-06-09.md) · [doc/KALENDARZ-WALIDACJI-2026.md](doc/KALENDARZ-WALIDACJI-2026.md)
- **Backtest**: `scripts/backtest/` (6 hipotez, 3 lata Form 4) · ściąga [doc/STOCKPULSE-CHEATSHEET-2026-04-17.md](doc/STOCKPULSE-CHEATSHEET-2026-04-17.md)
- **Raporty tygodniowe**: [doc/reports/](doc/reports/)
- **Dip research (POZA aplikacją, od 27.10.2026)**: `~/dip-research/` — osobny skrypt Pythona + cron 15:00 PL + `claude -p`; codzienny raport top-10 spadków na Telegram (NIE-sygnał); przegląd 01.02.2027/N=20 w KALENDARZU. Nie integrować z kodem StockPulse (decyzja usera).
- **Uptime Kuma (POZA aplikacją, od 07.11.2026)**: `~/uptime-kuma/` — panel `:3002`, 11 monitorów (API `/api/health`, most `:8787`, kontenery przez docker.sock, NAS, pogodynka), alerty botem StockPulse; nowe monitory dopisywać w `setup_monitors.py`. Nie zaalarmuje, gdy padnie cała malina (brak monitora z zewnątrz).
- **Backup tygodniowy**: `scripts/backup-weekly.sh` (cron nd 03:15) — baza + `.env` + pamięć Claude'a + dane backtestu lokalnie w `backups/` (retencja 8); off-site (AES-256, Telegram, limit 45 MB): baza + `.env` + pamięć zawsze, dane backtestu tylko gdy się mieszczą. Kontrola: `logs/backup-weekly.log` (`TELEGRAM OK`).
