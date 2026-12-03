import { autoriseerMcp, trekMcpTokenIn, wisselMcpToken } from '@/lib/dashboard/stadsgeestMcpAuth'
import { turso } from '@/lib/turso'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const acties = {
  authorize: autoriseerMcp,
  token: wisselMcpToken,
  revoke: trekMcpTokenIn,
}

async function behandel(request: Request, { params }: RouteContext<'/api/mcp-oauth/[actie]'>) {
  const { actie } = await params
  if (!Object.hasOwn(acties, actie)) return new Response(null, { status: 404 })
  const headers = { 'Cache-Control': 'no-store' }
  if (request.method === 'GET' && actie !== 'authorize') {
    return new Response(null, { status: 405, headers: { ...headers, Allow: 'POST' } })
  }
  if (!turso) return Response.json({ error: 'temporarily_unavailable' }, { status: 503, headers })
  try {
    return await acties[actie as keyof typeof acties](request, turso)
  } catch {
    console.error('[stadsgeest-mcp] Autorisatie tijdelijk onbereikbaar.')
    return Response.json({ error: 'temporarily_unavailable' }, { status: 503, headers })
  }
}

export async function GET(request: Request, context: RouteContext<'/api/mcp-oauth/[actie]'>) {
  return behandel(request, context)
}

export async function POST(request: Request, context: RouteContext<'/api/mcp-oauth/[actie]'>) {
  return behandel(request, context)
}
