import { NextResponse } from 'next/server'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { createAdminClient } from '@/lib/supabase/admin'
import { getSupabasePublishableKey, getSupabaseUrl, isSupabaseConfigured } from '@/lib/supabase/config'
import { rateLimit } from '@/lib/rate-limit'
import {
  verifySensorEvent,
  type SensorClassification,
  type SensorEventRow,
} from '@/lib/sensor/pipeline'

const eventSchema = z.object({
  client_event_id: z.string().trim().min(8).max(64),
  detected_at: z.string().datetime({ offset: true }),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  gps_accuracy_m: z.number().min(0).max(10000).nullable().optional(),
  speed_mps: z.number().min(0).max(90).nullable().optional(),
  classification: z.enum(['pothole', 'speed_breaker', 'rough_road', 'unknown']),
  confidence: z.number().min(0).max(1),
  severity: z.enum(['low', 'medium', 'high', 'critical']).nullable().optional(),
  peak_accel_mps2: z.number().min(0).max(200).nullable().optional(),
  peak_gyro_rads: z.number().min(0).max(100).nullable().optional(),
  features: z.record(z.string(), z.number()).optional(),
  model_version: z.string().max(64).nullable().optional(),
})

const payloadSchema = z.object({
  device: z.object({
    device_id: z.string().trim().min(4).max(120),
    platform: z.enum(['android', 'ios']).default('android'),
    app_version: z.string().max(32).optional(),
    device_model: z.string().max(120).optional(),
  }),
  consent: z.literal(true),
  session: z
    .object({
      client_session_id: z.string().trim().min(8).max(64),
      started_at: z.string().datetime({ offset: true }),
      ended_at: z.string().datetime({ offset: true }).nullable().optional(),
      status: z.enum(['active', 'completed', 'aborted']).default('active'),
    })
    .optional(),
  events: z.array(eventSchema).max(200),
})

const MAX_FUTURE_SKEW_MS = 5 * 60 * 1000
const MAX_EVENT_AGE_MS = 90 * 24 * 60 * 60 * 1000

async function authenticate(request: Request) {
  if (!isSupabaseConfigured()) return null
  const header = request.headers.get('authorization') ?? ''
  const token = header.toLowerCase().startsWith('bearer ') ? header.slice(7).trim() : ''
  if (!token) return null

  const supabase = createSupabaseClient(
    getSupabaseUrl()!,
    getSupabasePublishableKey()!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  )
  const { data, error } = await supabase.auth.getUser(token)
  if (error || !data.user) return null

  // A disabled account keeps a valid JWT until it expires; check the profile.
  const { data: profile } = await supabase
    .from('user_profiles')
    .select('is_active')
    .eq('id', data.user.id)
    .maybeSingle()
  if (profile && profile.is_active === false) return null

  return data.user
}

export async function POST(request: Request) {
  const user = await authenticate(request)
  if (!user) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  }

  const limit = rateLimit(`sensor:${user.id}`, 30, 60_000)
  if (!limit.ok) {
    return NextResponse.json(
      { error: 'rate_limited', retry_after_seconds: limit.retryAfterSeconds },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } },
    )
  }

  let json: unknown
  try {
    json = await request.json()
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 })
  }

  const parsed = payloadSchema.safeParse(json)
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'invalid_payload', issues: parsed.error.issues.slice(0, 8).map((issue) => issue.message) },
      { status: 422 },
    )
  }

  const payload = parsed.data
  const now = Date.now()
  const admin = createAdminClient()

  const { data: device, error: deviceError } = await admin
    .from('sensor_devices')
    .upsert(
      {
        user_id: user.id,
        device_id: payload.device.device_id,
        platform: payload.device.platform,
        app_version: payload.device.app_version ?? null,
        device_model: payload.device.device_model ?? null,
        consent_granted_at: new Date(now).toISOString(),
        is_active: true,
        last_seen_at: new Date(now).toISOString(),
      },
      { onConflict: 'user_id,device_id' },
    )
    .select('id, is_active')
    .single()

  if (deviceError || !device) {
    console.log('[v0] sensor device upsert failed:', deviceError?.message)
    return NextResponse.json({ error: 'device_registration_failed' }, { status: 500 })
  }
  if (!device.is_active) {
    return NextResponse.json({ error: 'device_disabled' }, { status: 403 })
  }

  let sessionId: string | null = null
  if (payload.session) {
    // client_session_id is unique per row, so never upsert it blindly: a client
    // could otherwise overwrite another user's session record.
    const { data: existingSession } = await admin
      .from('sensor_sessions')
      .select('id, user_id, device_id')
      .eq('client_session_id', payload.session.client_session_id)
      .maybeSingle()

    if (existingSession) {
      if (existingSession.user_id === user.id && existingSession.device_id === device.id) {
        await admin
          .from('sensor_sessions')
          .update({ ended_at: payload.session.ended_at ?? null, status: payload.session.status })
          .eq('id', existingSession.id)
        sessionId = existingSession.id
      }
    } else {
      const { data: createdSession } = await admin
        .from('sensor_sessions')
        .insert({
          device_id: device.id,
          user_id: user.id,
          client_session_id: payload.session.client_session_id,
          started_at: payload.session.started_at,
          ended_at: payload.session.ended_at ?? null,
          status: payload.session.status,
        })
        .select('id')
        .single()
      sessionId = createdSession?.id ?? null
    }
  }

  const accepted: { client_event_id: string; verification_status: string; verification_reason: string | null }[] = []
  const rejected: { client_event_id: string; reason: string }[] = []

  const rows: Record<string, unknown>[] = []
  for (const event of payload.events) {
    const detected = new Date(event.detected_at).getTime()
    if (Number.isNaN(detected)) {
      rejected.push({ client_event_id: event.client_event_id, reason: 'invalid_timestamp' })
      continue
    }
    if (detected - now > MAX_FUTURE_SKEW_MS) {
      rejected.push({ client_event_id: event.client_event_id, reason: 'timestamp_in_future' })
      continue
    }
    if (now - detected > MAX_EVENT_AGE_MS) {
      rejected.push({ client_event_id: event.client_event_id, reason: 'event_too_old' })
      continue
    }
    rows.push({
      device_id: device.id,
      user_id: user.id,
      session_id: sessionId,
      client_event_id: event.client_event_id,
      detected_at: event.detected_at,
      latitude: event.latitude,
      longitude: event.longitude,
      gps_accuracy_m: event.gps_accuracy_m ?? null,
      speed_mps: event.speed_mps ?? null,
      classification: event.classification,
      confidence: event.confidence,
      severity: event.severity ?? null,
      peak_accel_mps2: event.peak_accel_mps2 ?? null,
      peak_gyro_rads: event.peak_gyro_rads ?? null,
      features: event.features ?? null,
      model_version: event.model_version ?? null,
    })
  }

  if (rows.length > 0) {
    // ON CONFLICT DO NOTHING on (device_id, client_event_id) makes offline retries idempotent.
    const { data: inserted, error: insertError } = await admin
      .from('sensor_events')
      .upsert(rows, { onConflict: 'device_id,client_event_id', ignoreDuplicates: true })
      .select(
        'id, device_id, user_id, session_id, client_event_id, detected_at, latitude, longitude, gps_accuracy_m, speed_mps, classification, confidence, severity, peak_accel_mps2, peak_gyro_rads, model_version, verification_status, verification_reason, corroboration_count, report_id',
      )

    if (insertError) {
      console.log('[v0] sensor event insert failed:', insertError.message)
      return NextResponse.json({ error: 'ingest_failed' }, { status: 500 })
    }

    for (const row of (inserted ?? []) as SensorEventRow[]) {
      const outcome = await verifySensorEvent(admin, row)
      await admin
        .from('sensor_events')
        .update({
          verification_status: outcome.status,
          verification_reason: outcome.reason,
          corroboration_count: outcome.corroborationCount,
        })
        .eq('id', row.id)

      if (outcome.matchingReportId) {
        await admin.from('road_reports').update({ sensor_corroborated: true }).eq('id', outcome.matchingReportId)
      }

      accepted.push({
        client_event_id: row.client_event_id,
        verification_status: outcome.status,
        verification_reason: outcome.reason,
      })
    }
  }

  const insertedCount = accepted.length
  return NextResponse.json({
    device_id: device.id,
    received: payload.events.length,
    inserted: insertedCount,
    duplicates: payload.events.length - insertedCount - rejected.length,
    rejected,
    results: accepted,
  })
}

export async function GET(request: Request) {
  const user = await authenticate(request)
  if (!user) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  }

  const deviceId = new URL(request.url).searchParams.get('device_id')
  if (!deviceId) {
    return NextResponse.json({ error: 'device_id_required' }, { status: 400 })
  }

  const admin = createAdminClient()
  const { data: device } = await admin
    .from('sensor_devices')
    .select('id')
    .eq('user_id', user.id)
    .eq('device_id', deviceId)
    .maybeSingle()

  if (!device) {
    return NextResponse.json({ events: [] })
  }

  const { data: events } = await admin
    .from('sensor_events')
    .select('id, client_event_id, detected_at, classification, confidence, verification_status, verification_reason, report_id')
    .eq('device_id', device.id)
    .order('detected_at', { ascending: false })
    .limit(100)

  return NextResponse.json({ events: events ?? [] })
}

export function OPTIONS() {
  return new NextResponse(null, { status: 204 })
}

export type { SensorClassification }
