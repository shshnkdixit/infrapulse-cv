import { timingSafeEqual } from 'node:crypto'
import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { CITY } from '@/lib/domain'
import { promoteCorroboratedSensorEvents } from '@/lib/sensor/pipeline'

export const dynamic = 'force-dynamic'

type AuthResult = { ok: true } | { ok: false; status: number; error: string; detail: string }

/**
 * Fails closed: the route only runs for a caller that presents CRON_SECRET.
 * Vercel Cron sends `Authorization: Bearer $CRON_SECRET` automatically once
 * the variable is set; the `x-vercel-cron` marker alone is spoofable and is
 * not accepted as authentication.
 */
function authorize(request: Request): AuthResult {
  const secret = process.env.CRON_SECRET
  if (!secret || secret.length < 16) {
    return {
      ok: false,
      status: 503,
      error: 'cron_not_configured',
      detail: 'CRON_SECRET is not set (minimum 16 characters). Configure it in the project environment before scheduling this route.',
    }
  }

  const header = request.headers.get('authorization') ?? ''
  const expected = `Bearer ${secret}`
  const provided = Buffer.from(header)
  const wanted = Buffer.from(expected)
  const matches = provided.length === wanted.length && timingSafeEqual(provided, wanted)
  if (!matches) {
    return { ok: false, status: 401, error: 'unauthorized', detail: 'Provide Authorization: Bearer <CRON_SECRET>.' }
  }
  return { ok: true }
}

/**
 * Scheduled maintenance endpoint: SLA escalation, sensor cluster promotion
 * and public analytics refresh. Call with `Authorization: Bearer <CRON_SECRET>`.
 */
async function run(request: Request) {
  const auth = authorize(request)
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error, detail: auth.detail }, { status: auth.status })
  }

  try {
    const admin = createAdminClient()

    const { data: sla, error: slaError } = await admin.rpc('run_sla_escalation')
    if (slaError) {
      console.log('[v0] sla escalation failed:', slaError.message)
      return NextResponse.json({ error: 'sla_failed' }, { status: 500 })
    }

    const promotion = await promoteCorroboratedSensorEvents(admin)

    const { error: refreshError } = await admin.rpc('refresh_public_analytics', { p_city: CITY })
    if (refreshError) {
      console.log('[v0] analytics refresh failed:', refreshError.message)
    }

    return NextResponse.json({
      sla,
      promotion: { promoted: promotion.promoted, skipped: promotion.skipped },
      analytics_refreshed: !refreshError,
    })
  } catch (error) {
    console.log('[v0] cron run failed:', error instanceof Error ? error.message : error)
    return NextResponse.json({ error: 'cron_failed' }, { status: 500 })
  }
}

export async function GET(request: Request) {
  return run(request)
}

export async function POST(request: Request) {
  return run(request)
}
