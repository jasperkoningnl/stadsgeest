import { MCP_OAUTH_METADATA } from '@/lib/dashboard/stadsgeestMcpAuth'

export function GET() {
  return Response.json(MCP_OAUTH_METADATA)
}
