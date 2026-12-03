# Testen en verifiëren

**Doel:** reproduceerbare minimale controles.
**Status:** gezaghebbend.
**Lees wanneer:** bij iedere codewijziging.

## Commando's

Vanuit de repowortel:

```powershell
npm run lint
npm test
npm run build
```

`npm test` draait de offline scraper-, detectie- en weger-tests via het eigen
package in `scraper/`. `npm run test:dashboard` draait de tests van de pure
dashboardhelpers (`src/lib/dashboard/__tests__/`, briefingparser en
naamontleding) rechtstreeks met Node (type stripping, dus imports met `.ts`).
`npm run test:mcp` controleert de ChatGPT-koppeling via HTTP en OAuth
met een tijdelijke testdatabase. `npm run check` voert lint, de drie testsets
en de build achter elkaar uit. Database-afhankelijke schema- en entity-tests staan apart onder
`npm --prefix scraper run test:integration`; draai die alleen met geldige
productietoegang en behandel ze als gerichte livecontrole.

## Bewijsniveau

- Unit- en integratietests bewijzen het gedrag van code en fixtures.
- Een dry-run bewijst dat adapters en regels zonder productiewrites doorlopen.
- Een gerichte livecontrole bewijst aantallen, planning of database-effecten.
- Een exitcode 0 zonder controle van uitvoer, rijen of zichtbare toestand is
  geen volledige verificatie.

## Adapter- en migratiecontract

Een nieuwe bron krijgt kleine, geanonimiseerde fixtures met de vastgelegde
bronrespons en verwachte genormaliseerde records; voeg verwachte entiteiten toe
wanneer matching onderdeel van de adapter is. Dek minimaal af:

- parsercontract en lokale filtering;
- identieke herhaalrun/idempotentie;
- baseline zonder historisch event;
- betekenisvolle wijziging versus parser- of metadatawijziging;
- schema-drift, lege of afgeschermde waarden en verwijderingsgedrag;
- foutisolatie en dry-run zonder productiewrites.

Schema- en seedmigraties vereisen daarnaast controle van tabellen, kolommen,
indexen, herhaalbaarheid en behoud van bestaande data. Gebruik de ingebouwde
Node-testrunner en voeg geen testdependency toe zonder concrete noodzaak.

Gebruik nooit productiegeheimen in testfixtures of CI. GitHub Actions bouwt
zonder `.env` en mag daarom alleen paden uitvoeren die netjes met ontbrekende
productievariabelen omgaan.

De lokale map `scraper/__tests__/detection-engine/` was bij de migratie nog
niet gevolgd. Classificeer en commit die niet automatisch.

## Fase-3-verificatie

De gevolgde suite `scraper/__tests__/phase3/adapters.test.cjs` gebruikt kleine
fixtures voor AFM XML/CSV, DNB, RVO, KOOP en NDW. Zij dekt daarnaast Inspectie-
BRIN/oordeeldrempels, politie-kleine-aantallen, wijkaggregatie, directe
wijkregels, stijgingen en dalingen, landelijke correctie, meervoudige toetsing,
selectiediversiteit, het gemeentelijke overzicht per 1.000 inwoners, mogelijke
locatieclusters, tijdelijke databasefouten en beide politieterugtests. Ook geometrische buffer,
broncadans, stabiele feedidentiteit en tweerunsverwijdering zijn gedekt. De
volledige AFM-ZIP, RVO-export, NDW-gzip en CBS-OData
blijven live/dry-run-controles en worden niet in Git opgenomen.

Voor fase 3 is naast `npm test` vereist:

```powershell
node scraper/audit-phase3.cjs
node scraper/backtest-phase3.cjs
node scraper/src/kg/detection-run.cjs --dry-run --skip-rules --adapters=<bron>
npm --prefix scraper run test:integration
```

Een productiebaseline moet `baseline:true` en nul events tonen; de onmiddellijke
herhaalrun moet `baseline:false`, uitsluitend `unchanged` en nul events tonen.
Controleer na installatie van `Stadsgeest NDW` zowel het log als
`LastTaskResult = 0`.

## Fase-4-verificatie

De fixture-suite `scraper/__tests__/phase4/adapters.test.cjs` dekt exacte lokale
filters, XLSX/ODS inclusief streaming, JSON-LD, kalender- en governancegrenzen,
SensorThings-geometrie, stabiele SEVESO-naamvarianten, R8 en de drempels voor
R15/R16. Het gedeelde fase-3-diffcontract blijft de idempotentie, baseline en
tweerunsverwijdering bewijzen.

Voer na de additieve migratie en bron-dry-runs uit:

```powershell
node scraper/audit-phase4.cjs
node scraper/backtest-phase4.cjs
npm --prefix scraper run test:integration
```

De audit vereist per fase-4-bron een baseline, twee geslaagde productieruns en
een laatste run zonder nieuwe, gewijzigde of verwijderde records. Samen Meten
wordt voor die gecontroleerde nulmeting tijdelijk aangezet en blijft daarna in
de gewone planning uitgeschakeld.

## Fase-5-verificatie

De gevolgde fixturetest `scraper/__tests__/phase5/learning-loop.test.cjs`
controleert URL- en feedbackdeduplicatie, reden/dimensies, unieke
artikeluitkomsten en de exacte identiteit van R1–R16. De integratietest
controleert de additieve tabellen, kolommen, unieke indexen, volledige
feedbackcontexten en het verbod op ongeldige toegepaste kalibraties.

Voor productiecontrole:

```powershell
node scraper/migrate-phase5.cjs
node scraper/migrate-phase5.cjs
node scraper/run-phase5-evaluation.cjs --rolling-days=28
node scraper/run-phase5-evaluation.cjs --rolling-days=28
node scraper/audit-phase5.cjs
node scraper/retain-phase5-feedback.cjs
```

Beide migraties moeten dezelfde telling tonen en beide evaluaties dezelfde ID en
invoerhash. De audit moet nul verweesde feedback, nul ongeldige automatische
aanpassingen en nul ontbrekende of dubbele artikeluitkomsten melden. Een kleine
steekproef bewijst alleen reproduceerbaarheid, niet kwaliteitsverbetering.

## Slotaudits fase 0–2

```powershell
node scraper/audit-phase0.cjs
node scraper/audit-phase1.cjs
node scraper/audit-phase2.cjs
```

Fase 0 controleert de historische en actuele baseline, tabellen, ruwe
herverwerkingsinvoer en KOOP-deduplicatie. Fase 1 rapporteert BAG-dekking,
seedprovenance, mergeveiligheid en de handmatig gelabelde golden set; status
`open` is correct zolang een blokker resteert. Fase 2 replayt productie-events,
eist minimaal vijf graph-afhankelijke matches en voert dezelfde R3-controle
zonder graphcontext uit. De fase-1-audit telt exacte BAG-matches plus
gemotiveerde uitzonderingen. De fase-2-audit vereist dat ieder event van de
vergunningbrug via een gekoppelde organisatie een bevestigde BAG-locatie bereikt.

Voer vóór de fase-1-audit de idempotente migratie
`node scraper/migrate-phase1-golden-review.cjs` uit. De audit leest de
Jasper-only beoordelingen uit Turso; alleen `same` en `different` tellen mee
voor het minimum van 200 en de vereiste precision van 98%.
