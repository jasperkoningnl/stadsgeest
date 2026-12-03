import { createHash, randomBytes } from 'node:crypto'
import type { Client } from '@libsql/client'
import { actieveDashboardGebruikers, huidigeGebruiker } from '../dashboardAuth.ts'

export const MCP_ORIGIN = 'https://stadsgeest.nl'
export const MCP_RESOURCE = `${MCP_ORIGIN}/api/mcp`
export const MCP_SCOPE = 'stadsgeest:read'
const oauthPad = '/api/mcp-oauth'
const CHATGPT_CLIENT = 'https://chatgpt.com/oauth/client.json'
const CHATGPT_CALLBACK = 'https://chatgpt.com/connector_platform_oauth_redirect'
const TOEGANG_DUUR = 60 * 60
const KOPPELING_DUUR = 30 * 24 * 60 * 60
const CODE_DUUR = 5 * 60
const CHALLENGE = /^[A-Za-z0-9_-]{43}$/
const TOKEN = /^(?:sg2_)?[A-Za-z0-9_-]{43}$/
const VERIFIER = /^[A-Za-z0-9._~-]{43,128}$/
const GEEN_CACHE = { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' }

export const MCP_RESOURCE_METADATA = {
  resource: MCP_RESOURCE,
  resource_name: 'Stadsgeest',
  authorization_servers: [MCP_ORIGIN],
  bearer_methods_supported: ['header'],
  scopes_supported: [MCP_SCOPE],
}

export const MCP_OAUTH_METADATA = {
  issuer: MCP_ORIGIN,
  authorization_endpoint: `${MCP_ORIGIN}${oauthPad}/authorize`,
  token_endpoint: `${MCP_ORIGIN}${oauthPad}/token`,
  revocation_endpoint: `${MCP_ORIGIN}${oauthPad}/revoke`,
  authorization_response_iss_parameter_supported: true,
  client_id_metadata_document_supported: true,
  code_challenge_methods_supported: ['S256'],
  response_types_supported: ['code'],
  grant_types_supported: ['authorization_code', 'refresh_token'],
  token_endpoint_auth_methods_supported: ['none'],
  revocation_endpoint_auth_methods_supported: ['none'],
  scopes_supported: [MCP_SCOPE],
}

const nu = () => Math.floor(Date.now() / 1000)
// De vorige versie accepteert alleen tokens van 43 tekens. Zo kan zij bij een
// rollback geen nieuwe redactiegrant met de oude Jasper-rechten uitvoeren.
const token = () => `sg2_${randomBytes(32).toString('base64url')}`
const hash = (waarde: string) => createHash('sha256').update(waarde).digest('base64url')

function fout(error: string, status = 400) {
  return Response.json({ error }, { status, headers: GEEN_CACHE })
}

export function mcpLoginVereist(ongeldig: boolean) {
  const metadata = `${MCP_ORIGIN}/.well-known/oauth-protected-resource/api/mcp`
  const challenge = `Bearer resource_metadata="${metadata}", scope="${MCP_SCOPE}"`
  return new Response(null, {
    status: 401,
    headers: { ...GEEN_CACHE, 'WWW-Authenticate': ongeldig ? `${challenge}, error="invalid_token"` : challenge },
  })
}

export async function mcpGebruiker(db: Client, accessToken: string): Promise<string | null> {
  if (!TOKEN.test(accessToken)) return null
  const tijd = nu()
  const r = await db.execute({
    sql: 'SELECT gebruiker FROM mcp_oauth_grants WHERE access_hash=? AND access_vervalt>? AND vervalt>?',
    args: [hash(accessToken), tijd, tijd],
  })
  const gebruiker = r.rows[0]?.gebruiker
  return typeof gebruiker === 'string' && actieveDashboardGebruikers().includes(gebruiker) ? gebruiker : null
}

function uniekeVelden(params: URLSearchParams, velden: string[]) {
  return velden.every(veld => params.getAll(veld).length <= 1)
}

function geldigeScope(params: URLSearchParams) {
  return (params.get('resource') ?? MCP_RESOURCE) === MCP_RESOURCE &&
         (params.get('scope') ?? MCP_SCOPE) === MCP_SCOPE
}

function terugNaarChatGPT(velden: Record<string, string>, state: string) {
  const locatie = new URL(CHATGPT_CALLBACK)
  locatie.search = new URLSearchParams({ ...velden, state, iss: MCP_ORIGIN }).toString()
  return new Response(null, { status: 303, headers: { ...GEEN_CACHE, Location: locatie.href } })
}

let clientGeldigTot = 0
export async function valideerChatGPTMetadata(vraag: typeof fetch = fetch) {
  if (clientGeldigTot > Date.now()) return true
  // Eén vooraf bekende HTTPS-URL. Volg geen verwijzingen vanuit het document.
  const antwoord = await vraag(CHATGPT_CLIENT, {
    redirect: 'error',
    signal: AbortSignal.timeout(6000),
    headers: { Accept: 'application/json' },
  })
  if (!antwoord.ok) return false
  const metadata = await antwoord.json()
  const geldig = metadata?.client_id === CHATGPT_CLIENT &&
    Array.isArray(metadata.redirect_uris) && metadata.redirect_uris.includes(CHATGPT_CALLBACK) &&
    Array.isArray(metadata.token_endpoint_auth_methods_supported) &&
    metadata.token_endpoint_auth_methods_supported.includes('none')
  if (geldig) clientGeldigTot = Date.now() + 15 * 60 * 1000
  return geldig
}

async function leesFormulier(request: Request) {
  if (!request.headers.get('content-type')?.match(/^application\/x-www-form-urlencoded(?:\s*;|$)/i)) return null
  const reader = request.body?.getReader()
  if (!reader) return null
  const decoder = new TextDecoder()
  let inhoud = ''
  let lengte = 0
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) return new URLSearchParams(inhoud + decoder.decode())
      lengte += value.byteLength
      if (lengte > 8192) {
        await reader.cancel()
        return null
      }
      inhoud += decoder.decode(value, { stream: true })
    }
  } finally {
    reader.releaseLock()
  }
}

const TOESTEMMING = `<!doctype html>
<html lang="nl"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>ChatGPT verbinden met Stadsgeest</title>
<style>
body { margin: 0; padding: 2rem 1rem; background: #f5f2eb; color: #24231f; font: 1rem/1.5 system-ui, sans-serif }
main { max-width: 32rem; margin: 8vh auto; padding: 1.5rem; border: 1px solid #d6d1c5; background: #fff }
h1 { margin: 0; font-size: 1.6rem; line-height: 1.2 }
form { display: flex; gap: .75rem; flex-wrap: wrap }
button { font: inherit; cursor: pointer; border: 1px solid #24231f; background: #fff; padding: .5rem .85rem }
button[value="toestaan"] { background: #24231f; color: #fff }
</style>
<main><h1>ChatGPT verbinden met Stadsgeest</h1>
<p>Geef ChatGPT toestemming om je tips, bronverwijzingen en bestaande Woo-analyses te lezen.</p>
<form method="post">
<button name="besluit" value="toestaan">Toegang geven</button>
<button name="besluit" value="weigeren">Annuleren</button>
</form></main></html>`

export async function autoriseerMcp(request: Request, db: Client, valideerClient = valideerChatGPTMetadata) {
  const url = new URL(request.url)
  const params = url.searchParams
  const state = params.get('state')
  const challenge = params.get('code_challenge')
  const velden = ['client_id', 'redirect_uri', 'response_type', 'state', 'code_challenge', 'code_challenge_method', 'resource', 'scope']
  if (url.search.length > 4096 || !uniekeVelden(params, velden) ||
      params.get('client_id') !== CHATGPT_CLIENT || params.get('redirect_uri') !== CHATGPT_CALLBACK ||
      params.get('response_type') !== 'code' || !state || state.length > 1024 ||
      params.get('code_challenge_method') !== 'S256' || !challenge || !CHALLENGE.test(challenge) || !geldigeScope(params)) {
    return fout('invalid_request')
  }

  const gebruiker = await huidigeGebruiker(request.headers.get('cookie'))
  const actief = gebruiker !== null && actieveDashboardGebruikers().includes(gebruiker)
  if (request.method === 'GET') {
    if (!gebruiker) {
      const login = new URL('/login', MCP_ORIGIN)
      login.searchParams.set('from', `${oauthPad}/authorize${url.search}`)
      return new Response(null, { status: 303, headers: { ...GEEN_CACHE, Location: login.href } })
    }
    if (!actief) return fout('access_denied', 403)
    if (!await valideerClient()) return fout('temporarily_unavailable', 503)
    return new Response(TOESTEMMING, {
      headers: {
        ...GEEN_CACHE,
        // Met no-referrer verstuurt het formulier Origin: null, ook op dezelfde site.
        'Referrer-Policy': 'same-origin',
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self' https://chatgpt.com",
      },
    })
  }

  if (!actief || request.headers.get('origin') !== MCP_ORIGIN) return fout('access_denied', 403)
  const formulier = await leesFormulier(request)
  if (formulier?.getAll('besluit').length !== 1) return fout('invalid_request')
  const besluit = formulier?.get('besluit')
  if (besluit === 'weigeren') return terugNaarChatGPT({ error: 'access_denied' }, state)
  if (besluit !== 'toestaan') return fout('invalid_request')
  if (!await valideerClient()) return fout('temporarily_unavailable', 503)
  const code = token()
  const tijd = nu()
  await db.batch([
    { sql: 'DELETE FROM mcp_oauth_grants WHERE vervalt<=?', args: [tijd] },
    {
      sql: 'INSERT INTO mcp_oauth_grants (code_hash, pkce, vervalt, gebruiker) VALUES (?, ?, ?, ?)',
      args: [hash(code), challenge, tijd + CODE_DUUR, gebruiker],
    },
  ], 'write')
  return terugNaarChatGPT({ code }, state)
}

export async function wisselMcpToken(request: Request, db: Client) {
  const params = await leesFormulier(request)
  const velden = ['client_id', 'scope', 'resource', 'grant_type', 'code', 'code_verifier', 'redirect_uri', 'refresh_token']
  if (!params || !uniekeVelden(params, velden) || !geldigeScope(params)) return fout('invalid_request')
  if (params.get('client_id') !== CHATGPT_CLIENT || request.headers.has('authorization')) return fout('invalid_client', 401)

  const actieveGebruikers = actieveDashboardGebruikers()
  if (!actieveGebruikers.length) return fout('invalid_grant')
  const actieveVoorwaarde = `gebruiker IN (${actieveGebruikers.map(() => '?').join(', ')})`
  const grantType = params.get('grant_type')
  const accessToken = token()
  const refreshToken = token()
  const tijd = nu()
  const accessVervalt = tijd + TOEGANG_DUUR
  let resultaat
  if (grantType === 'authorization_code') {
    const code = params.get('code') ?? ''
    const verifier = params.get('code_verifier') ?? ''
    if (params.get('redirect_uri') !== CHATGPT_CALLBACK || !TOKEN.test(code) || !VERIFIER.test(verifier)) return fout('invalid_grant')
    resultaat = await db.execute({
      sql: `UPDATE mcp_oauth_grants SET code_hash=NULL, pkce=NULL, access_hash=?, access_vervalt=?, refresh_hash=?, vervalt=?
            WHERE code_hash=? AND pkce=? AND vervalt>? AND ${actieveVoorwaarde} RETURNING access_vervalt`,
      args: [hash(accessToken), accessVervalt, hash(refreshToken), tijd + KOPPELING_DUUR, hash(code), hash(verifier), tijd, ...actieveGebruikers],
    })
  } else if (grantType === 'refresh_token') {
    const refresh = params.get('refresh_token') ?? ''
    if (!TOKEN.test(refresh)) return fout('invalid_grant')
    resultaat = await db.execute({
      sql: `UPDATE mcp_oauth_grants SET access_hash=?, access_vervalt=MIN(?,vervalt), refresh_hash=?
            WHERE refresh_hash=? AND vervalt>? AND ${actieveVoorwaarde} RETURNING access_vervalt`,
      args: [hash(accessToken), accessVervalt, hash(refreshToken), hash(refresh), tijd, ...actieveGebruikers],
    })
  } else {
    return fout('unsupported_grant_type')
  }
  if (!resultaat.rows.length) return fout('invalid_grant')
  return Response.json({
    access_token: accessToken,
    refresh_token: refreshToken,
    token_type: 'Bearer',
    expires_in: Number(resultaat.rows[0].access_vervalt) - tijd,
    scope: MCP_SCOPE,
  }, { headers: GEEN_CACHE })
}

export async function trekMcpTokenIn(request: Request, db: Client) {
  const params = await leesFormulier(request)
  if (!params || !uniekeVelden(params, ['client_id', 'token'])) return fout('invalid_request')
  if (params.get('client_id') !== CHATGPT_CLIENT || request.headers.has('authorization')) return fout('invalid_client', 401)
  const waarde = params.get('token') ?? ''
  if (TOKEN.test(waarde)) {
    const tokenHash = hash(waarde)
    await db.execute({ sql: 'DELETE FROM mcp_oauth_grants WHERE access_hash=? OR refresh_hash=?', args: [tokenHash, tokenHash] })
  }
  return new Response(null, { headers: GEEN_CACHE })
}
