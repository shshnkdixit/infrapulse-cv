import { NextResponse } from 'next/server'
import { getAiServiceHealth } from '@/lib/ai/service'

export const dynamic = 'force-dynamic'

export async function GET() {
  const health = await getAiServiceHealth()
  return NextResponse.json(health, { headers: { 'Cache-Control': 'no-store' } })
}
