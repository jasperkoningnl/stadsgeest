import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'
import { after, before, test } from 'node:test'
import { createClient } from '@libsql/client'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { maakSessie } from '../src/lib/dashboardAuth.ts'
import { maakStadsgeestServer } from '../src/lib/dashboard/stadsgeestMcp.mjs'
import { behandelMcp } from '../src/lib/dashboard/stadsgeestMcpHttp.ts'
import { autoriseerMcp, MCP_ORIGIN, MCP_RESOURCE, MCP_SCOPE, trekMcpTokenIn, wisselMcpToken } from '../src/lib/dashboard/stadsgeestMcpAuth.ts'
import wooSchema from '../scraper/src/woo-factor-schema.cjs'
import oauthSchema from '../scraper/migrate-stadsgeest-mcp.cjs'

let client
let dbHttp
const hash = waarde => createHash('sha256').update(waarde).digest('base64url')
const bestaandJasperToken = randomBytes(32).toString('base64url')
const access = waarde => ({ authorization: `Bearer ${waarde}` })

before(async () => {
  dbHttp = createClient({ url: 'file::memory:' })
  await dbHttp.executeMultiple(`
      CREATE TABLE dossiers (id INTEGER PRIMARY KEY, naam TEXT, slug TEXT UNIQUE);
      CREATE TABLE tips (id INTEGER PRIMARY KEY, titel TEXT, kern TEXT, gemeente TEXT, categorie TEXT,
        soort TEXT, score INTEGER, status TEXT, created_at TEXT, dossier_id INTEGER, trefwoorden TEXT,
        briefing TEXT, vervolgvragen TEXT, score_motivatie TEXT, artikel_url TEXT, actor TEXT);
      CREATE INDEX idx_tips_status ON tips(status, score DESC);
      CREATE INDEX idx_tips_dossier ON tips(dossier_id);
      CREATE TABLE tip_signals (tip_id INTEGER, signal_id INTEGER, rol TEXT, PRIMARY KEY (tip_id, signal_id));
      CREATE TABLE signal_items (signal_id INTEGER, raw_item_id INTEGER, PRIMARY KEY (signal_id, raw_item_id));
      CREATE TABLE raw_items (id INTEGER PRIMARY KEY, title TEXT, external_url TEXT, source_id INTEGER,
        published_at TEXT, scraped_at TEXT, content TEXT);
      CREATE TABLE sources (id INTEGER PRIMARY KEY, name TEXT, tier INTEGER, bronrol TEXT);

      INSERT INTO dossiers VALUES (1, 'Wijkteams en zorg', 'wijkteams'), (2, 'Andere zaak', 'andere-zaak');
      INSERT INTO tips VALUES
        (1, 'Afrekening', 'Minder inzet', 'Amersfoort', 'zorg', 'verdieping', 8, 'wachtrij',
          '2026-10-17T15:00:00Z', 1, '["terugvordering"]', 'Briefing', '["Vervolgvraag?"]', 'Motivatie', NULL, 'intern'),
        (2, 'Wijkteams Leusden', 'Financiering', 'Leusden', 'zorg', 'patroon', 7, 'geparkeerd',
          '2026-10-17 16:00:00', 1, NULL, NULL, NULL, 'Motivatie', NULL, 'intern'),
        (3, 'Sporen', 'Afzonderlijke tip', 'regio', NULL, 'nieuwsfeit', 5, 'gepubliceerd',
          '2026-10-18 00:00:00', NULL, NULL, NULL, NULL, 'Motivatie', 'https://example.org/artikel', 'intern');

      INSERT INTO tip_signals VALUES (1, 10, 'dragend'), (1, 11, 'context');
      INSERT INTO signal_items VALUES (10, 100), (11, 100), (11, 101);
      INSERT INTO raw_items VALUES
        (100, 'Primaire bron', 'https://example.org/primair', 1, '2026-10-16', '2026-10-17', 'Ruwe tekst'),
        (101, 'Media', 'javascript:alert(1)', 2, NULL, '2026-10-17', '');
      INSERT INTO sources VALUES (1, 'Gemeente', 1, NULL), (2, 'Media', 3, 'spiegel');
  `)
  await dbHttp.batch(wooSchema.SCHEMA, 'write')
  await dbHttp.batch(oauthSchema.statements, 'write')
  const straks = Math.floor(Date.now() / 1000) + 3600
  await dbHttp.execute({
    sql: 'INSERT INTO mcp_oauth_grants (access_hash, access_vervalt, vervalt) VALUES (?, ?, ?)',
    args: [hash(bestaandJasperToken), straks, straks],
  })
  const controle = { datum: '2026-10-17', handeling: 'Gezocht op titel', resultaat: 'Controle gedaan', status: 'voltooid' }
  const analyse = {
    id: 'wijkteams-leemte',
    dossier_slug: 'wijkteams',
    titel: 'Onderliggende afrekening',
    vraag: 'Welke stukken dragen de terugvordering?',
    belang: 'Inzicht in lokale zorgcapaciteit',
    vermoeden: 'De bron noemt een terugvordering',
    ontstaansgrond: 'afgeleid',
    houder: 'Gemeente Amersfoort',
    periode: { van: '2026-01-01', tot: '2026-10-17' },
    documenten: ['Vaststellingsstukken'],
    tegenverklaring: 'Een andere periode kan de daling verklaren',
    uitkomst: 'informatieleemte',
    beperking: 'Alleen de gecontroleerde bronnen',
    vervolg: 'Vraag de afrekening op',
    controle: { technisch: [controle], online: [controle] },
    bronnen: [{ titel: 'Rapport', url: 'https://example.org/rapport', toelichting: 'Primaire bron' }],
    concept: 'Oude tekst',
    actor: 'intern',
  }
  const gevonden = { ...analyse, id: 'wijkteams-gevonden', uitkomst: 'document_gevonden', concept: '' }
  const bewaarWoo = `INSERT INTO woo_factor_cases
    (id, dossier_id, analyse_json, analyse_hash, concept, besluit, revision, decided_by, updated_at)
    VALUES (?, ?, ?, 'fixture', ?, ?, ?, 'intern', ?)`
  await dbHttp.batch([
    { sql: bewaarWoo, args: [analyse.id, 1, JSON.stringify(analyse), 'Actuele tekst', 'goedgekeurd', 2, '2026-10-18'] },
    { sql: bewaarWoo, args: [gevonden.id, 1, JSON.stringify(gevonden), '', 'te_beoordelen', 1, '2026-10-17'] },
    `INSERT INTO woo_factor_cases (id, dossier_id, analyse_json, analyse_hash)
      VALUES ('andere-analyse', 2, '{"titel":"Onvoltooid","uitkomst":"in_onderzoek"}', 'fixture')`,
  ], 'write')

  await oauthSchema.migreer(dbHttp)
  await oauthSchema.migreer(dbHttp)
  const server = maakStadsgeestServer(async (sql, args) => {
    assert.match(sql.trimStart(), /^(SELECT|WITH)\b/)
    const plan = await dbHttp.execute({ sql: `EXPLAIN QUERY PLAN ${sql}`, args })
    for (const { detail } of plan.rows) {
      assert.doesNotMatch(detail, /^SCAN (ri|raw_items)\b/)
    }
    return (await dbHttp.execute({ sql, args })).rows
  }, { alleWooAnalyses: true })
  client = new Client({ name: 'stadsgeest-test', version: '1.0.0' })
  const [serverTransport, clientTransport] = InMemoryTransport.createLinkedPair()
  await server.connect(serverTransport)
  await client.connect(clientTransport)
})

after(async () => {
  await client?.close()
  dbHttp?.close()
})

async function roepAan(naam, invoer) {
  const resultaat = await client.callTool({ name: `stadsgeest_${naam}`, arguments: invoer })
  assert.notEqual(resultaat.isError, true, resultaat.content?.[0]?.text)
  return resultaat.structuredContent
}

async function verbindHttpMcp(accessToken) {
  const httpClient = new Client({ name: 'stadsgeest-http-test', version: '1.0.0' })
  const transport = new StreamableHTTPClientTransport(new URL(MCP_RESOURCE), {
    requestInit: { headers: access(accessToken) },
    fetch: (url, init) => behandelMcp(new Request(url, init), dbHttp),
  })
  await httpClient.connect(transport)
  return httpClient
}

test('OAuth schermt alle drie MCP-functies af en een geldig token opent een tip met bronnen', async () => {
  process.env.DASHBOARD_SESSIE_SECRET = 'uitsluitend-voor-lokale-stadsgeest-mcp-fixtures'
  process.env.DASHBOARD_WACHTWOORD_HASH_JASPER = 'a'.repeat(64)
  process.env.DASHBOARD_WACHTWOORD_HASH_PIEN = 'b'.repeat(64)
  delete process.env.DASHBOARD_WACHTWOORD_HASH_GIDEON
  const clientId = 'https://chatgpt.com/oauth/client.json'
  const redirectUri = 'https://chatgpt.com/connector_platform_oauth_redirect'
  const verifier = randomBytes(32).toString('base64url')
  const autorisatieUrl = new URL('/api/mcp-oauth/authorize', MCP_ORIGIN)
  autorisatieUrl.search = new URLSearchParams({
    client_id: clientId, redirect_uri: redirectUri, response_type: 'code', state: 'test-state',
    code_challenge_method: 'S256', code_challenge: hash(verifier), resource: MCP_RESOURCE, scope: MCP_SCOPE,
  }).toString()
  const cookie = async gebruiker => `sg_sessie=${(await maakSessie(gebruiker)).waarde}`
  const autoriseer = (headers = {}, besluit) => autoriseerMcp(new Request(autorisatieUrl, besluit ? {
    method: 'POST', headers, body: new URLSearchParams({ besluit }),
  } : { headers }), dbHttp, async () => true)
  const tokenVerzoek = velden => new Request(`${MCP_ORIGIN}/api/mcp-oauth/token`, {
    method: 'POST', body: new URLSearchParams({ client_id: clientId, resource: MCP_RESOURCE, ...velden }),
  })

  const anoniem = await behandelMcp(new Request(MCP_RESOURCE), dbHttp)
  assert.equal(anoniem.status, 401)
  assert.match(anoniem.headers.get('WWW-Authenticate'), /oauth-protected-resource\/api\/mcp/)
  const login = await autoriseer()
  assert.equal(new URL(login.headers.get('Location')).pathname, '/login')
  const cookieJasper = await cookie('jasper')
  assert.equal((await autoriseer({ cookie: await cookie('gideon') })).status, 403)
  assert.equal((await autoriseer({ cookie: cookieJasper }, 'toestaan')).status, 403)
  assert.equal((await autoriseer({ cookie: cookieJasper, origin: 'null' }, 'toestaan')).status, 403)
  assert.equal((await autoriseer({ cookie: cookieJasper, origin: 'https://example.org' }, 'toestaan')).status, 403)
  const toestemming = await autoriseer({ cookie: cookieJasper })
  assert.equal(toestemming.headers.get('Referrer-Policy'), 'same-origin')
  assert.match(await toestemming.text(), /Toegang geven/)
  const verkeerdeCallback = new URL(autorisatieUrl)
  verkeerdeCallback.searchParams.set('redirect_uri', 'https://example.org/callback')
  assert.equal((await autoriseerMcp(new Request(verkeerdeCallback), dbHttp, async () => true)).status, 400)
  const toestemmingsHeaders = { cookie: cookieJasper, origin: MCP_ORIGIN }
  const geweigerd = await autoriseer(toestemmingsHeaders, 'weigeren')
  assert.equal(new URL(geweigerd.headers.get('location')).searchParams.get('error'), 'access_denied')
  const toegestaan = await autoriseer(toestemmingsHeaders, 'toestaan')
  const antwoord = new URL(toegestaan.headers.get('location'))
  assert.equal(antwoord.origin + antwoord.pathname, redirectUri)
  assert.equal(antwoord.searchParams.get('state'), 'test-state')
  assert.equal(antwoord.searchParams.get('iss'), MCP_ORIGIN)
  const codeVelden = { grant_type: 'authorization_code', code: antwoord.searchParams.get('code'), redirect_uri: redirectUri, code_verifier: verifier }
  assert.equal((await wisselMcpToken(tokenVerzoek({ ...codeVelden, code_verifier: 'x'.repeat(43) }), dbHttp)).status, 400)
  assert.equal((await wisselMcpToken(tokenVerzoek({ ...codeVelden, resource: 'https://example.org/' }), dbHttp)).status, 400)
  const [eersteWissel, tweedeWissel] = await Promise.all([
    wisselMcpToken(tokenVerzoek(codeVelden), dbHttp),
    wisselMcpToken(tokenVerzoek(codeVelden), dbHttp),
  ])
  assert.deepEqual([eersteWissel.status, tweedeWissel.status].sort(), [200, 400])
  const toegang = await [eersteWissel, tweedeWissel].find(r => r.ok).json()
  assert.equal((await behandelMcp(new Request(MCP_RESOURCE, { headers: access('x'.repeat(43)) }), dbHttp)).status, 401)

  const httpClient = await verbindHttpMcp(toegang.access_token)
  try {
    const { tools } = await httpClient.listTools()
    assert.deepEqual(tools.map(tool => tool.name).sort(),
      ['stadsgeest_lees_woo', 'stadsgeest_open_tip', 'stadsgeest_zoek_tips'])
    assert.ok(tools.every(tool => tool.annotations.readOnlyHint && !tool.annotations.destructiveHint))
    const gevonden = await httpClient.callTool({ name: 'stadsgeest_zoek_tips', arguments: { zoekterm: 'terugvordering' } })
    assert.deepEqual(gevonden.structuredContent.tips.map(tip => tip.id), [1])
    const { structuredContent } = await httpClient.callTool({ name: 'stadsgeest_open_tip', arguments: { tip_id: 1 } })
    assert.equal(structuredContent.tip.briefing, 'Briefing')
    assert.equal(structuredContent.tip.actor, undefined)
    assert.deepEqual(structuredContent.bronnen.map(b => [b.titel, b.url, b.rol, b.spiegel]), [
      ['Primaire bron', 'https://example.org/primair', 'dragend', false],
      ['Media', null, 'context', true],
    ])
    assert.equal(structuredContent.volgende_bron_offset, null)
    const woo = await httpClient.callTool({ name: 'stadsgeest_lees_woo', arguments: { analyse_id: 'wijkteams-leemte' } })
    assert.equal(woo.structuredContent.analyse.concept, 'Actuele tekst')
  } finally {
    await httpClient.close()
  }
  await dbHttp.execute({ sql: 'UPDATE mcp_oauth_grants SET access_vervalt=0 WHERE access_hash=?', args: [hash(toegang.access_token)] })
  assert.equal((await behandelMcp(new Request(MCP_RESOURCE, { headers: access(toegang.access_token) }), dbHttp)).status, 401)
  const refresh = { grant_type: 'refresh_token', refresh_token: toegang.refresh_token }
  const vernieuwd = await (await wisselMcpToken(tokenVerzoek(refresh), dbHttp)).json()
  assert.ok(vernieuwd.access_token)
  assert.equal((await wisselMcpToken(tokenVerzoek(refresh), dbHttp)).status, 400)
  assert.equal((await behandelMcp(new Request(MCP_RESOURCE, { headers: access(toegang.access_token) }), dbHttp)).status, 401)
  assert.equal((await trekMcpTokenIn(tokenVerzoek({ token: vernieuwd.refresh_token }), dbHttp)).status, 200)
  assert.equal((await behandelMcp(new Request(MCP_RESOURCE, { headers: access(vernieuwd.access_token) }), dbHttp)).status, 401)

  const redactieHeaders = { cookie: await cookie('pien'), origin: MCP_ORIGIN }
  assert.equal((await autoriseer(redactieHeaders)).status, 200)
  const redactieCode = async () => {
    const toestemming = await autoriseer(redactieHeaders, 'toestaan')
    assert.equal(toestemming.status, 303)
    return new URL(toestemming.headers.get('location')).searchParams.get('code')
  }
  const openstaandeCode = await redactieCode()
  const redactieWissel = await wisselMcpToken(tokenVerzoek({ ...codeVelden, code: await redactieCode() }), dbHttp)
  assert.equal(redactieWissel.status, 200)
  const redactietoegang = await redactieWissel.json()
  assert.match(redactietoegang.access_token, /^sg2_/)
  const redactieClient = await verbindHttpMcp(redactietoegang.access_token)
  try {
    const tips = await redactieClient.callTool({ name: 'stadsgeest_zoek_tips', arguments: { zoekterm: 'terugvordering' } })
    assert.deepEqual(tips.structuredContent.tips.map(tip => tip.id), [1])
    const tip = await redactieClient.callTool({ name: 'stadsgeest_open_tip', arguments: { tip_id: 1 } })
    assert.equal(tip.structuredContent.bronnen[0].url, 'https://example.org/primair')
    const woo = await redactieClient.callTool({ name: 'stadsgeest_lees_woo', arguments: { dossier_slug: 'wijkteams' } })
    assert.deepEqual(woo.structuredContent.analyses.map(a => a.id), ['wijkteams-leemte'])
    const voorstel = await redactieClient.callTool({ name: 'stadsgeest_lees_woo', arguments: { analyse_id: 'wijkteams-leemte' } })
    assert.equal(voorstel.structuredContent.analyse.concept, 'Actuele tekst')
    const afgevallen = await redactieClient.callTool({ name: 'stadsgeest_lees_woo', arguments: { analyse_id: 'wijkteams-gevonden' } })
    assert.equal(afgevallen.isError, true)
  } finally {
    await redactieClient.close()
  }

  delete process.env.DASHBOARD_WACHTWOORD_HASH_PIEN
  assert.equal((await autoriseer(redactieHeaders, 'toestaan')).status, 403)
  assert.equal((await wisselMcpToken(tokenVerzoek({ ...codeVelden, code: openstaandeCode }), dbHttp)).status, 400)
  assert.equal((await wisselMcpToken(tokenVerzoek({ grant_type: 'refresh_token', refresh_token: redactietoegang.refresh_token }), dbHttp)).status, 400)
  assert.equal((await behandelMcp(new Request(MCP_RESOURCE, { headers: access(redactietoegang.access_token) }), dbHttp)).status, 401)

  const oudeKoppeling = await verbindHttpMcp(bestaandJasperToken)
  try {
    const nogBeschikbaar = await oudeKoppeling.callTool({ name: 'stadsgeest_lees_woo', arguments: { analyse_id: 'wijkteams-gevonden' } })
    assert.equal(nogBeschikbaar.structuredContent.analyse.uitkomst, 'document_gevonden')
  } finally {
    await oudeKoppeling.close()
  }
})

test('zoeken combineert trefwoorden en filters, doorloopt pagina’s en retourneert echte tiplinks', async () => {
  const zoekopdracht = { zoekterm: 'WIJKTEAMS terugvordering', status: 'wachtrij', gemeente: 'Amersfoort',
    dossier_slug: 'wijkteams', vanaf: '2026-10-17', tot_en_met: '2026-10-17' }
  const { tips } = await roepAan('zoek_tips', zoekopdracht)
  assert.equal(tips[0].tip_url, 'https://stadsgeest.nl/nieuwsplein33/tip/1')
  assert.deepEqual(tips.map(tip => tip.id), [1])
  assert.equal(tips[0].briefing, undefined)
  const pagina = await roepAan('zoek_tips', { limiet: 1 })
  assert.deepEqual(pagina.tips.map(tip => tip.id), [3])
  assert.equal(pagina.volgende_offset, 1)
  const vervolg = await roepAan('zoek_tips', { limiet: 2, offset: pagina.volgende_offset })
  assert.deepEqual(vervolg.tips.map(tip => tip.id), [2, 1])
  assert.equal(vervolg.volgende_offset, null)
  assert.deepEqual((await roepAan('zoek_tips', { zoekterm: "x' OR 1=1" })).tips, [])
  assert.deepEqual((await roepAan('open_tip', { tip_id: 1 })).bronnen.map(bron => bron.titel), ['Primaire bron', 'Media'])
})

test('Woo zoekt per dossier of tip en leest de analyse met actuele concepttekst en bewijsgrens', async () => {
  const opTip = await roepAan('lees_woo', { tip_id: 1 })
  const opDossier = await roepAan('lees_woo', { dossier_slug: 'wijkteams' })
  assert.deepEqual(opTip, opDossier)
  assert.deepEqual(opTip.analyses.map(a => [a.id, a.uitkomst, a.redactioneel_besluit]), [
    ['wijkteams-leemte', 'informatieleemte', 'goedgekeurd'],
    ['wijkteams-gevonden', 'document_gevonden', null],
  ])
  const detail = await roepAan('lees_woo', { analyse_id: opTip.analyses[0].id })
  assert.equal(detail.analyse.concept, 'Actuele tekst')
  assert.equal(detail.analyse.ontstaansgrond, 'afgeleid')
  assert.equal(detail.analyse.controle.online[0].status, 'voltooid')
  assert.equal(detail.analyse.actor, undefined)
  assert.equal(detail.versie, 2)
  assert.equal(detail.decided_by, undefined)
  const zonderLeemte = await roepAan('lees_woo', { analyse_id: opTip.analyses[1].id })
  assert.equal(zonderLeemte.analyse.concept, null)
  assert.deepEqual((await roepAan('lees_woo', { tip_id: 3 })).analyses, [])
})

test('ongeldige invoer, ontbrekende tip en onbekende bewerking leveren geen gegevens', async () => {
  for (const [name, invoer] of [
    ['stadsgeest_zoek_tips', { limiet: 21 }],
    ['stadsgeest_zoek_tips', { vanaf: '2026-02-29' }],
    ['stadsgeest_zoek_tips', { vanaf: '2026-10-18', tot_en_met: '2026-10-17' }],
    ['stadsgeest_open_tip', { tip_id: 999 }],
    ['stadsgeest_lees_woo', { analyse_id: 'wijkteams-leemte', tip_id: 1 }],
    ['stadsgeest_lees_woo', { analyse_id: 'onbekend' }],
    ['stadsgeest_lees_woo', { analyse_id: 'wijkteams-leemte', actie: 'goedkeuren' }],
  ]) {
    const resultaat = await client.callTool({ name, arguments: invoer })
    assert.equal(resultaat.isError, true)
    assert.equal(resultaat.structuredContent, undefined)
  }
  const onbekend = await client.callTool({ name: 'stadsgeest_bewerk_woo', arguments: {} })
  assert.equal(onbekend.isError, true)
  assert.match(onbekend.content[0].text, /not found/i)
})
