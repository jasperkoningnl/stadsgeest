# Open punten

**Doel:** één bijgehouden lijst van wat de overdrachten open laten.
**Status:** bijgewerkt 2026-10-05; samengesteld uit de overdrachten van week 40.
**Lees wanneer:** bij vervolgwerk aan keten, bronnen of dashboard.

Eén regel per punt, met de datum van de overdracht waar het uit komt. Schrap een
punt zodra het is opgelost; de uitleg staat in het weekbestand. Cijfers staan in
`../STAND.md`.

## Wacht op Jasper

- Stadsgeest-plugin installeren (12-03).
- Turso: plan verhogen of verbruik terugbrengen; 35% van het maandquotum op 5 oktober.
- Statenstukken: strengere toets (treffers naar lengte) of achtergrondstatus voor grote provinciebrede stukken (10-02).
- Tier 3: andere oplossing dan niet meer opslaan (10-04). Rolcontrole in de API-routes en de weekmailroute zijn geparkeerd.
- Staan `WEEKMAIL_ONTVANGERS` en `CRON_SECRET` op Vercel? Vanuit de repo niet te controleren (10-02, 10-03).
- Dossiers: additieve velden voor baan (intern/openbaar) en open vraag/wederhoor (10-01).
- Dossiergraaf: niet-gekoppelde organisatienamen als eigen knoop, of eerst de KG verrijken (10-01).
- Clusteren op zaakkenmerk: steekproef beoordelen en beslissen wat er gebeurt als een nieuw stuk bij een al weggezette zaak hoort (10-05).
- Bevestigen dat de PowerShell/node-vensters overdag (11:30-run en uurlijkse healthcheck) weg zijn na `windowsHide` en `conhost --headless` (10-17).

## Keten en bewaking

- Brongezondheid mist fetchrunfouten en bronfouten wanneer de runner zelf slaagt; Samen Meten meldt `geen_runs` ondanks bewuste uitschakeling. De Stadsbron leverde op 4 november weer succesvol (10-28, 11-04).
- Intakecontrole: GGD zeven bronfouten, B&W en Raad van State elk twee fouten, raadsinformatie-API twee timeouts; foutdetails en zaakbundeling gericht herstellen (11-04).
- Kamp Amersfoort geeft sinds 4 oktober elke nacht `error` zonder foutmelding (10-04).
- NDW in de gecombineerde detectierun: rond 11 oktober nakijken of `ndw` op `ok` staat binnen de heaplimiet (10-04).
- Bij hergebruik van een vast kopiepad kan Windows-hernoeming nog `EBUSY` geven. De dagelijkse weger en onderzoek gebruiken een uniek pad zonder hernoemen (11-18).
- `Kon scrape_runs niet bijwerken ... fetch failed` in het errorlog van `scrape-dagelijks`; oorzaak onbekend (10-03).
- De tests van de ANBI-bestuursmonitor schrijven bij elke testrun in de echte snapshotmap (10-04).
- Wekelijks archiefonderzoek mislukte op 30 september (`fetch failed`); geen herkansing ingebouwd.
- De weger slaat dagen over als het budget op is; dat wordt nergens gemeld.

## Bronnen en tekst

- Raad Amersfoort via Notubiz (bron 168): de achterstand loopt binnen en geeft tijdelijk meer signalen; tekst boven 200.000 tekens gaat bij deze scraper verloren (10-04).
- Ingekomen stukken: 458 met alleen metadata; de griffie hernummert, waardoor stukken dubbel worden opgeslagen (10-03).
- B&W-stukken worden bij het splitsen afgekapt op 50.000 tekens; een besluitenlijst op 500.000 tekens en 50 pagina's per pdf (10-02, 10-04).
- 23 uitspraken in bron 17 hebben alleen metadata; signalen van vóór 1 september zijn niet opnieuw aangeboden (10-03).
- Didam-patronen van de bron 'Grond en vastgoed' de eerste weken nakijken op gemiste en valse treffers (10-03).
- B&W-besluitenlijsten Leusden ontbreken; op de notebook nagaan of Notubiz Leusden ze heeft (10-02).
- OCR-drempel voor leesbaarheid (0,08) is op 45 teksten bepaald (10-03).
- R5: de stijging van verkeersmisdrijven (1.3.1) kan een registratiewijziging zijn; niet nagevraagd (10-02).

## Dashboard

- De beslisflow, de bulkafsluiting en de andere wijzigingen van 3 oktober zijn niet in een browser tegen productie geklikt (10-03).
- Rond 10 oktober de tab Beheer > Redactie lezen: daalt de ouderdom van de wachtrij, wordt de bulkafsluiting gebruikt (10-03).
- Maandag de weekmail controleren (10-03).

## Leerloop

- Controleer vanaf 19 november de slotstand van de weger en geplande onderzoeksopvolging bij een gedeeltelijke weging. De inhaalslag van 18 november verwerkte tien signalen en twee cases. De overige open signalen, vervallen cases en broncontroles blijven beschikbaar (11-18).

- Algemene documentvoorbereiding is aangesloten; grotere Jev-proef afgerond (200 ontwikkelparen, 59 bruikbare controleparen). Meerwaarde voor echte tips nog niet gemeten. Jev helpt kandidaatselectie maar onthoudt zich te weinig bij metadata; Codex-controle blijft nodig. Geen doorlopende betaalde taak (10-12).
- Echte dagruns 13/14 oktober naast Jev gezet: 0/9 andere vervolgacties door extra documentcontext; bustip had geen documentverbanden. Parkeercontextlabels bleken te ruim, documentversies blijven aandachtspunt. Nog geen causale tipwinst of gelijkwaardige zelfstandige Jev-weger aangetoond (10-14).

- De augustus-reviewcyclus van fase 5 staat open.
- Golden set fase 1: met de huidige beoordelingen is 98% precisie niet haalbaar; de vijf afwijkingen bekijken.
