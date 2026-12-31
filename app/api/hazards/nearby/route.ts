import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { rateLimit } from '@/lib/rate-limit'
import { CATEGORIES } from '@/lib/domain'

export const dynamic = 'force-dynamic'

const MAX_RADIUS_M = 10000

export async function GET(request: Request) {
  const url = new URL(request.url)
  const lat = Number(url.searchParams.get('lat'))
  const lng = Number(url.searchParams.get('lng'))
  const radius = Math.min(MAX_RADIUS_M, Math.max(100, Number(url.searchParams.get('radius')) || 2000))
  const category = url.searchParams.get('category')

  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return NextResponse.json({ error: 'valid_lat_lng_required' }, { status: 400 })
  }
  if (category && !(CATEGORIES as readonly string[]).includes(category)) {
    return NextResponse.json({ error: 'unknown_category' }, { status: 400 })
  }

  // Coarse IP bucket; the endpoint is public and read-only.
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'anonymous'
  const limit = rateLimit(`hazards:${ip}`, 60, 60_000)
  if (!limit.ok) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 })
  }

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('nearby_public_hazards', {
    p_lat: lat,
    p_lng: lng,
    p_radius_m: Math.round(radius),
    p_category: category || null,
    p_limit: 60,
  })

  if (error) {
    console.log('[v0] nearby hazards rpc failed:', error.message)
    return NextResponse.json({ error: 'lookup_failed' }, { status: 500 })
  }

  return NextResponse.json(
    { hazards: data ?? [], radius_m: Math.round(radius) },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
