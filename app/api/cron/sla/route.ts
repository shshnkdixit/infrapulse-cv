import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { CITY } from '@/lib/domain'
import { promoteCorroboratedSensorEvents } from '@/lib/sensor/pipeline'

/**
 * Scheduled maintenance endpoint: SLA escalation + sensor event promotion.
 * Configure a Vercel Cron (or any scheduler) to POST/GET this route with
 *   Authorization: Bearer <CRON_SECRET>
 * Vercel's own cron invocations carry `x-vercel-cron: 1`.
 */
async function run(request: Request) {
  const secret = process.env.CRON_SECRET
  const header = request.headers.get('authorization') ?? ''
  const vercelCron = request.headers.get('x-vercel-cron') === '1'

  if (!vercelCron && !(secret && header === `Bearer ${secret}`)) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  }

  const admin = createAdminClient()

  const { data: sla, error: slaError } = await admin.rpc('run_sla_escalation')
  if (slaError) {
    console.log('[v0] sla escalation failed:', slaError.message)
    return NextResponse.json({ error: 'sla_failed', detail: slaError.message }, { status: 500 })
  }

  const promotion = await promoteCorroboratedSensorEvents(admin)
  await admin.rpc('refresh_public_analytics', { p_city: CITY })

  return NextResponse.json({ sla, promotion })
}

export async function GET(request: Request) {
  return run(request)
}

export async function POST(request: Request) {
  return run(request)
}
