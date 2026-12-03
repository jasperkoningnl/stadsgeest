import { MCP_RESOURCE_METADATA } from '@/lib/dashboard/stadsgeestMcpAuth'

export function GET() {
  return Response.json(MCP_RESOURCE_METADATA)
}
