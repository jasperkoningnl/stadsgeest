# Documentatiekaart

**Doel:** minimale, betrouwbare leesroute voor Stadsgeest-taken.
**Status:** gezaghebbend; bijgewerkt 2026-10-05.
**Lees wanneer:** altijd, direct na `AGENTS.md`.

## Standaard

Lees `CURRENT.md` (vaste tekst) en voor cijfers `STAND.md` (gegenereerd). Kies
daarna alleen de route die bij de taak past:

| Taak | Lees daarnaast |
|---|---|
| Productdoel of begrippen | `PROJECT-OVERVIEW.md` |
| De Woo Factor | `WOO-FACTOR.md`, `WOO-FACTOR-PROEF-2026-10-17.md`, `../operations/WOO-FACTOR.md` |
| Stadsgeest in ChatGPT | [MCP-koppeling](RUNBOOKS/stadsgeest-mcp.md) |
| Frontend of dashboard | `ARCHITECTURE.md`, `TESTING.md` |
| Scraper, intake, detectie of database | `ARCHITECTURE.md`, `SOURCES.md`, `RUNBOOKS/operations.md`, `TESTING.md`, `DATABASE-LEZEN.md` |
| Query's, analyse, backfill of hulpscripts op Turso | `DATABASE-LEZEN.md` |
| Handmatige journalistieke onderzoeksproef | `ONDERZOEKSRONDE-2026-10-17.md`, `VOORSTEL-WEGER-ONDERZOEK.md`, `DATABASE-LEZEN.md` |
| Productiestoring of herstel | `RUNBOOKS/incident-response.md` en daarna alleen relevante logs |
| Deployment | `RUNBOOKS/deployment.md`, `TESTING.md` |
| Roadmap of uitbreidingsplan | `ROADMAP.md`, `PHASES/README.md`, daarna zo nodig het volledige `Stadsgeest_uitbreidingsplan_Claude.md` |
| Werk aan een specifieke fase | `PHASES/README.md`, daarna alleen het betreffende fasebestand |
| Roadmapafwijking of technische ontwerpbeslissing | `DECISIONS.md` en het relevante gezaghebbende document |
| Dagelijkse redactionele weging | `../operations/WEGER.md`, `EDITORIAL-PROFILE.md` |
| Dagelijkse onderzoeksopvolging en zelfstandige verkenning | `../operations/ONDERZOEK.md`, `EDITORIAL-PROFILE.md`, `DATABASE-LEZEN.md` |
| Wekelijkse supertipselectie | `../operations/SUPERTIP.md`, `EDITORIAL-PROFILE.md` |
| Documentlezer: grote stukken en uittreksels | `../operations/DOCUMENTLEZER.md`, `DATABASE-LEZEN.md` |
| Feedback, kwaliteitsmeting of privacy | `EDITORIAL-LEARNING.md`, `TESTING.md` |
| NER, documentvermeldingen of entiteitskwaliteit | `NER.md`, `ARCHITECTURE.md` |
| Adressen, BAG-koppeling of kruisverbanden | `ADRESKOPPELING.md` |
| Organisaties over bronnen heen (Splink, geld en toezicht) | `KOPPELING.md` |
| Historische vraag | `HISTORY/INDEX.md`, daarna gericht zoeken |

## Niet standaard lezen

- `STATUS.md`: alleen een verwijzer.
- `LOGBOEK.md`: productinhoud voor het dashboard.
- `HANDOFFS/`: weeklogs, alleen voor recente uitvoering of overdracht. Open
  punten staan in `HANDOFFS/OPEN.md`.
- `scraper/eenmalig/`: uitgevoerde inhaalslagen, migraties en controlescripts.
- `HISTORY/`, oude weekreviews, rapporten, exports en ontwerpen.
- Grote bronbestanden of onderzoeksnotities, tenzij de taak ze noemt.

## Eén gezaghebbende plek

Actuele toestand staat alleen in `CURRENT.md`, tellingen in `STAND.md`; duurzame projectuitleg in
`PROJECT-OVERVIEW.md`; techniek in `ARCHITECTURE.md`; bronbeleid in `SOURCES.md`;
uitvoering in `RUNBOOKS/`; leer- en privacycontract in `EDITORIAL-LEARNING.md`;
roadmap in `ROADMAP.md`; actieve scope in `PHASES/`;
afwijkingen en ontwerpbesluiten in `DECISIONS.md`. Andere bestanden linken
hiernaar en kopiëren de inhoud niet.
