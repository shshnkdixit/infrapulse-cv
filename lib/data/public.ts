import { createClient } from '@/lib/supabase/server'
import type { PublicMapReport, PublicStats } from '@/lib/types'

const STATS_FALLBACK: PublicStats = {
  city: 'Kanpur',
  total_reports: 0,
  resolved_reports: 0,
  verified_reports: 0,
  in_progress_reports: 0,
  pending_reports: 0,
  critical_open_reports: 0,
  avg_resolution_hours: null,
  refreshed_at: new Date().toISOString(),
}

export async function getPublicStats(): Promise<PublicStats> {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase.rpc('get_public_stats')
    if (error || !data) return STATS_FALLBACK
    return { ...STATS_FALLBACK, ...(data as Partial<PublicStats>) }
  } catch {
    return STATS_FALLBACK
  }
}

export async function getPublicMapReports(): Promise<PublicMapReport[]> {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase
      .from('public_report_map')
      .select(
        'complaint_id, category, severity, status, latitude, longitude, address, landmark, reported_at, resolved_at, ai_status, ownership_status, authority_name',
      )
      .order('reported_at', { ascending: false })
      .limit(2000)

    if (error || !data) return []
    return data as PublicMapReport[]
  } catch {
    return []
  }
}
