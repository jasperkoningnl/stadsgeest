# Stadsgeest in ChatGPT

De persoonlijke Stadsgeest-plugin draait op
[`https://stadsgeest.nl/api/mcp`](https://stadsgeest.nl/api/mcp). De server
leest actuele gegevens uit dezelfde database als het dashboard. De koppeling
authenticeert via de bestaande Stadsgeest-inlog en vraagt Jasper vervolgens
of ChatGPT de redactionele tips en Woo-analyses mag lezen.

## Installeren in ChatGPT

1. Ga naar [ChatGPT Plug-ins](https://chatgpt.com/plugins) en kies
   **Add custom MCP server**. Geef de plugin de naam **Stadsgeest**.
2. Selecteer **Server URL** en plak `https://stadsgeest.nl/api/mcp`.
   Kies **OAuth** en laat de client-ID en het geheim leeg. Kies **Client ID
   Metadata Document (CIMD)** als ChatGPT vraagt naar de registratiemethode.
3. Maak en installeer de plugin als persoonlijke plugin. Kies **Verbinden**
   zodra ChatGPT daarom vraagt. De inlog en het toestemmingsscherm staan
   op `stadsgeest.nl`. Log daar in als Jasper en kies **Toegang geven**.
4. Open een Work-chat en selecteer **@Stadsgeest**. ChatGPT toont het
   resultaat in die chat.

De plugin zoekt tips op trefwoorden, dossier, gemeente, aanmaakperiode en
status. Een geopende tip levert de briefing, vervolgvragen, bronlinks en de
dossierlink. Woo-analyses zijn opvraagbaar per tip, dossier of analyse-ID.
Het analyse-ID opent het controlelog, de bewijsgrens en, als er een voorstel
is, het actuele concept met besluitstatus. Het dashboard blijft de plek voor
redactionele besluiten. [OpenAI-koppelinstructies](https://developers.openai.com/plugins/deploy/connect-chatgpt)

## Uitrollen en controleren

1. Voer de aanvullende migratie uit vanuit de repowortel.

   ```powershell
   node --env-file=scraper/.env scraper/migrate-stadsgeest-mcp.cjs
   ```

   De migratie maakt een autorisatietabel en index. De autorisatie gebruikt
   de bestaande Turso- en dashboardsessieconfiguratie van Vercel.
2. Voer `npm run check` uit en push de wijziging naar `main`. Controleer
   live dat een verzoek zonder toegang een 401 oplevert en beide
   metadatadocumenten achter `/.well-known/` bereikbaar zijn. Controleer
   ook of de OAuth-autorisatie begint op de bestaande login.
3. Installeer de plugin in ChatGPT en probeer een opdracht zoals hieronder.
   Vergelijk de bronlinks en Woo-uitkomst met het dashboard.

> Zoek tips over de wijkteams in Amersfoort. Open de relevantste tip met
> bronlinks en kijk of er voor het dossier al een Woo-analyse bestaat.

`npm run test:mcp` test met verzonnen redactiegegevens, inclusief toestemming,
verkeerde callback, verlopen of ongeldige toegang, eenmalige codes en
intrekken van tokens. De server accepteert de bekende ChatGPT-client,
PKCE S256 en de scope `stadsgeest:read`. De database bewaart hashes van
de toegangsbewijzen. Een koppeling verloopt na dertig dagen en kan in
ChatGPT opnieuw verbonden worden.
