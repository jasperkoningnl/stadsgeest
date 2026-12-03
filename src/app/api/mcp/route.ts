import { behandelMcp } from '@/lib/dashboard/stadsgeestMcpHttp'
import { turso } from '@/lib/turso'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  return behandelMcp(request, turso)
}

export async function POST(request: Request) {
  return behandelMcp(request, turso)
}
