import 'server-only'
import { bboxDelta, haversineMeters } from '@/lib/geo'
import { CITY } from '@/lib/domain'
import { routeReportLocation } from '@/lib/routing'

export type SensorClassification = 'pothole' | 'speed_breaker' | 'rough_road' | 'unknown'
export type SensorVerificationStatus = 'pending' | 'corroborated' | 'review_required' | 'rejected' | 'promoted'

export type SensorEventRow = {
  id: string
  device_id: string
  user_id: string
  session_id: string | null
  client_event_id: string
  detected_at: string
  latitude: number
  longitude: number
  gps_accuracy_m: number | null
  speed_mps: number | null
  classification: SensorClassification
  confidence: number
  severity: 'low' | 'medium' | 'high' | 'critical' | null
  peak_accel_mps2: number | null
  peak_gyro_rads: number | null
  model_version: string | null
  verification_status: SensorVerificationStatus
  verification_reason: string | null
  corroboration_count: number
  report_id: string | null
}

type AdminClient = {
  from: (table: string) => any // eslint-disable-line @typescript-eslint/no-explicit-any
}

export const SENSOR_CORROBORATION_RADIUS_M = 100
export const SENSOR_EXISTING_REPORT_RADIUS_M = 75
export const SENSOR_MIN_CONFIDENCE = 0.45
export const SENSOR_REVIEW_CONFIDENCE = 0.6
export const SENSOR_MAX_GPS_ACCURACY_M = 150

export type VerificationOutcome = {
  status: SensorVerificationStatus
  reason: string
  corroborationCount: number
  matchingReportId: string | null
}

/**
 * Verification pipeline for a single ingested sensor event.
 *
 * Rules (all deterministic and explainable):
 *  - speed_breaker / unknown classifications never become complaints on their own.
 *  - poor GPS accuracy or low confidence -> rejected.
 *  - confidence below the review floor -> review_required.
 *  - two or more independent events nearby (or an existing open complaint for
 *    the same damage) -> corroborated, eligible for promotion.
 *  - a single event that is not corroborated stays 'pending' and is not actionable.
 */
export async function verifySensorEvent(
  admin: AdminClient,
  event: SensorEventRow,
): Promise<VerificationOutcome> {
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
  const { latDelta, lngDelta } = bboxDelta(SENSOR_CORROBORATION_RADIUS_M)

  const reject = (reason: string): VerificationOutcome => ({
    status: 'rejected',
    reason,
    corroborationCount: 0,
    matchingReportId: null,
  })

  if (event.classification === 'speed_breaker') {
    return reject('Classified as a speed breaker; not a road-damage signal.')
  }
  if (event.gps_accuracy_m !== null && event.gps_accuracy_m > SENSOR_MAX_GPS_ACCURACY_M) {
    return reject(`GPS accuracy ${Math.round(event.gps_accuracy_m)} m is too coarse to place an event.`)
  }
  if (event.confidence < SENSOR_MIN_CONFIDENCE) {
    return reject(`Classifier confidence ${(event.confidence * 100).toFixed(0)}% is below the ${SENSOR_MIN_CONFIDENCE * 100}% floor.`)
  }
  if (event.classification === 'unknown') {
    return {
      status: 'review_required',
      reason: 'Event was classified as unknown; a reviewer must confirm the signal.',
      corroborationCount: 0,
      matchingReportId: null,
    }
  }

  const { data: nearbyEvents } = await admin
    .from('sensor_events')
    .select('id, latitude, longitude, device_id, verification_status')
    .neq('id', event.id)
    .neq('verification_status', 'rejected')
    .in('classification', ['pothole', 'rough_road', 'unknown'])
    .gte('detected_at', since)
    .gte('latitude', event.latitude - latDelta)
    .lte('latitude', event.latitude + latDelta)
    .gte('longitude', event.longitude - lngDelta)
    .lte('longitude', event.longitude + lngDelta)
    .limit(60)

  const corroborating = ((nearbyEvents ?? []) as { latitude: number; longitude: number }[]).filter((row) =>
    haversineMeters(event.latitude, event.longitude, row.latitude, row.longitude) <= SENSOR_CORROBORATION_RADIUS_M,
  )

  const category = event.classification === 'pothole' ? 'pothole' : 'broken_surface'
  const reportBbox = bboxDelta(SENSOR_EXISTING_REPORT_RADIUS_M)
  const { data: nearbyReports } = await admin
    .from('road_reports')
    .select('id, complaint_id, latitude, longitude')
    .eq('category', category)
    .not('status', 'in', '("resolved","rejected","duplicate")')
    .gte('latitude', event.latitude - reportBbox.latDelta)
    .lte('latitude', event.latitude + reportBbox.latDelta)
    .gte('longitude', event.longitude - reportBbox.lngDelta)
    .lte('longitude', event.longitude + reportBbox.lngDelta)
    .limit(10)

  const matchingReport =
    ((nearbyReports ?? []) as { id: string; complaint_id: string; latitude: number; longitude: number }[]).find(
      (row) =>
        haversineMeters(event.latitude, event.longitude, row.latitude, row.longitude) <=
        SENSOR_EXISTING_REPORT_RADIUS_M,
    ) ?? null

  if (corroborating.length >= 2) {
    return {
      status: 'corroborated',
      reason: `${corroborating.length} other sensor events within ${SENSOR_CORROBORATION_RADIUS_M} m in the last 30 days corroborate this detection.`,
      corroborationCount: corroborating.length,
      matchingReportId: matchingReport?.id ?? null,
    }
  }

  if (matchingReport) {
    return {
      status: 'corroborated',
      reason: `Matches an existing open complaint ${matchingReport.id ? `(${matchingReport.complaint_id})` : ''} within ${SENSOR_EXISTING_REPORT_RADIUS_M} m.`,
      corroborationCount: Math.max(1, corroborating.length),
      matchingReportId: matchingReport.id,
    }
  }

  if (event.confidence < SENSOR_REVIEW_CONFIDENCE) {
    return {
      status: 'review_required',
      reason: `Single event with moderate confidence (${(event.confidence * 100).toFixed(0)}%); needs reviewer confirmation.`,
      corroborationCount: corroborating.length,
      matchingReportId: null,
    }
  }

  return {
    status: 'pending',
    reason: 'Single uncorroborated detection; not actionable until more events or a complaint confirm it.',
    corroborationCount: corroborating.length,
    matchingReportId: null,
  }
}

export type PromotionResult = {
  promoted: number
  reportIds: string[]
  skipped: number
}

/**
 * Turns corroborated sensor clusters into complaints for human review.
 * An event is promoted only when it is 'corroborated' AND at least one other
 * active event sits within 100 m, or it matches an existing open complaint
 * (in which case the existing complaint is marked as sensor-corroborated).
 */
export async function promoteCorroboratedSensorEvents(admin: AdminClient): Promise<PromotionResult> {
  const { data: candidates } = await admin
    .from('sensor_events')
    .select(
      'id, device_id, user_id, session_id, client_event_id, detected_at, latitude, longitude, gps_accuracy_m, speed_mps, classification, confidence, severity, peak_accel_mps2, peak_gyro_rads, model_version, verification_status, verification_reason, corroboration_count, report_id',
    )
    .eq('verification_status', 'corroborated')
    .is('report_id', null)
    .order('detected_at', { ascending: false })
    .limit(100)

  const events = (candidates ?? []) as SensorEventRow[]
  const reportIds: string[] = []
  let skipped = 0

  for (const event of events) {
    // Attach to an existing complaint when one is close by.
    const category = event.classification === 'pothole' ? 'pothole' : 'broken_surface'
    const bbox = bboxDelta(SENSOR_EXISTING_REPORT_RADIUS_M)
    const { data: nearbyReports } = await admin
      .from('road_reports')
      .select('id, latitude, longitude')
      .eq('category', category)
      .not('status', 'in', '("resolved","rejected","duplicate")')
      .gte('latitude', event.latitude - bbox.latDelta)
      .lte('latitude', event.latitude + bbox.latDelta)
      .gte('longitude', event.longitude - bbox.lngDelta)
      .lte('longitude', event.longitude + bbox.lngDelta)
      .limit(10)

    const existing = ((nearbyReports ?? []) as { id: string; latitude: number; longitude: number }[]).find(
      (row) =>
        haversineMeters(event.latitude, event.longitude, row.latitude, row.longitude) <=
        SENSOR_EXISTING_REPORT_RADIUS_M,
    )

    if (existing) {
      await admin.from('sensor_events').update({ report_id: existing.id }).eq('id', event.id)
      await admin.from('road_reports').update({ sensor_corroborated: true }).eq('id', existing.id)
      skipped += 1
      continue
    }

    // Require at least one other active event nearby before creating a new complaint.
    if (event.corroboration_count < 1) {
      skipped += 1
      continue
    }

    const ownership = await routeReportLocation(admin, {
      latitude: event.latitude,
      longitude: event.longitude,
    })

    const severity = event.severity ?? (event.classification === 'pothole' ? 'medium' : 'low')
    const description =
      `Drive Mode detected a possible ${event.classification.replace('_', ' ')} at this location ` +
      `(confidence ${(event.confidence * 100).toFixed(0)}%, ${event.corroboration_count + 1} corroborating sensor events within ${SENSOR_CORROBORATION_RADIUS_M} m). ` +
      `Detected without the camera; a reviewer must confirm the damage.`

    const { data: report, error } = await admin
      .from('road_reports')
      .insert({
        reporter_id: event.user_id,
        source: 'sensor',
        category,
        description,
        severity,
        status: 'pending_review',
        priority: severity === 'critical' ? 'urgent' : severity === 'high' ? 'high' : 'normal',
        latitude: event.latitude,
        longitude: event.longitude,
        location_accuracy_m: event.gps_accuracy_m,
        city: CITY,
        road_segment_id: ownership.segmentId,
        authority_id: ownership.authorityId,
        department_id: ownership.departmentId,
        maintenance_zone_id: ownership.zoneId,
        ownership_status: ownership.ownershipStatus,
        is_public: true,
        ai_status: 'not_configured',
        ai_model_version: event.model_version,
        sensor_corroborated: true,
        review_status: 'needs_review',
        reported_at: event.detected_at,
      })
      .select('id, complaint_id')
      .single()

    if (error || !report) {
      console.log('[v0] sensor promotion insert failed:', error?.message)
      skipped += 1
      continue
    }

    await admin.from('sensor_events').update({ report_id: report.id, verification_status: 'promoted' }).eq('id', event.id)
    await admin.from('complaint_updates').insert({
      report_id: report.id,
      status: 'pending_review',
      title: 'Drive Mode sensor detection',
      description,
      is_public: true,
      created_by: null,
    })
    await admin.from('notifications').insert({
      user_id: event.user_id,
      report_id: report.id,
      kind: 'sensor_promoted',
      title: `Sensor-detected hazard near you (${report.complaint_id})`,
      body: 'Drive Mode events near this spot were used to open a complaint for review. No photo was attached.',
    })
    if (ownership.needsVerification) {
      await admin.from('ownership_verification_queue').insert({
        report_id: report.id,
        reason: ownership.reason,
        candidate_segment_id: ownership.segmentId,
      })
    }
    reportIds.push(report.id)
  }

  return { promoted: reportIds.length, reportIds, skipped }
}
