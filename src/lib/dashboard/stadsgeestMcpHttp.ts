import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js'
import type { Client } from '@libsql/client'
import { maakStadsgeestServer } from './stadsgeestMcp.mjs'
import { mcpGebruiker, mcpLoginVereist, MCP_ORIGIN } from './stadsgeestMcpAuth.ts'

export async function behandelMcp(request: Request, db: Client | null) {
  const headers = { 'Cache-Control': 'no-store' }
  const origin = request.headers.get('origin')
  if (origin && origin !== MCP_ORIGIN && origin !== 'https://chatgpt.com') {
    return new Response(null, { status: 403, headers })
  }
  const autorisatie = request.headers.get('authorization')
  const accessToken = autorisatie?.match(/^Bearer ((?:sg2_)?[A-Za-z0-9_-]{43})$/i)?.[1]
  if (!accessToken) return mcpLoginVereist(Boolean(autorisatie))

  try {
    if (!db) return new Response(null, { status: 503, headers })
    const gebruiker = await mcpGebruiker(db, accessToken)
    if (!gebruiker) return mcpLoginVereist(true)
    if (request.method !== 'POST') return new Response(null, { status: 405, headers: { ...headers, Allow: 'POST' } })

    const server = maakStadsgeestServer(async (sql: string, args: (string | number)[]) =>
      (await db.execute({ sql, args })).rows, { alleWooAnalyses: gebruiker === 'jasper' })
    const transport = new WebStandardStreamableHTTPServerTransport({
      enableJsonResponse: true,
      maxRequestBodySize: 64 * 1024,
    })
    try {
      await server.connect(transport)
      const antwoord = await transport.handleRequest(request)
      const antwoordHeaders = new Headers(antwoord.headers)
      antwoordHeaders.set('Cache-Control', 'no-store')
      return new Response(antwoord.body, { status: antwoord.status, headers: antwoordHeaders })
    } finally {
      await server.close()
    }
  } catch {
    console.error('[stadsgeest-mcp] Verbinding mislukt.')
    return new Response(null, { status: 503, headers })
  }
}
