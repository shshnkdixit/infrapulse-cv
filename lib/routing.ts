import 'server-only'
import { bboxDelta, haversineMeters } from '@/lib/geo'

export type SegmentRecord = {
  id: string
  name: string
  road_code: string | null
  authority_id: string | null
  department_id: string | null
  maintenance_zone_id: string | null
  ownership_verified: boolean
  is_active: boolean
  start_lat: number | null
  start_lng: number | null
  end_lat: number | null
  end_lng: number | null
  corridor_radius_m: number | null
}

export type RoutedOwnership = {
  segmentId: string | null
  authorityId: string | null
  departmentId: string | null
  zoneId: string | null
  ownershipStatus: 'verified' | 'unverified' | 'ambiguous'
  reason: string
  needsVerification: boolean
}

type AdminClient = {
  from: (table: string) => any // eslint-disable-line @typescript-eslint/no-explicit-any
}

const METERS_PER_DEGREE = 111_320

/** Distance in metres from a point to the segment's centre line. */
export function distanceToSegmentMeters(lat: number, lng: number, segment: SegmentRecord): number {
  if (
    segment.start_lat === null ||
    segment.start_lng === null ||
    segment.end_lat === null ||
    segment.end_lng === null
  ) {
    return Number.POSITIVE_INFINITY
  }

  const cosLat = Math.cos((lat * Math.PI) / 180)
  const toX = (value: number) => (value - lng) * METERS_PER_DEGREE * cosLat
  const toY = (value: number) => (value - lat) * METERS_PER_DEGREE

  const ax = toX(segment.start_lng)
  const ay = toY(segment.start_lat)
  const bx = toX(segment.end_lng)
  const by = toY(segment.end_lat)

  const dx = bx - ax
  const dy = by - ay
  const lengthSq = dx * dx + dy * dy
  const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / lengthSq))
  const px = ax + t * dx
  const py = ay + t * dy
  return Math.hypot(px, py)
}

/** Finds the nearest active road segment within its corridor around the point. */
export function pickSegment(
  lat: number,
  lng: number,
  segments: SegmentRecord[],
  maxSearchMeters = 400,
): { segment: SegmentRecord; distance: number } | null {
  let best: { segment: SegmentRecord; distance: number } | null = null
  for (const segment of segments) {
    if (!segment.is_active) continue
    const corridor = segment.corridor_radius_m ?? 60
    const distance = distanceToSegmentMeters(lat, lng, segment)
    if (distance > Math.max(corridor, 0) && distance > maxSearchMeters) continue
    if (distance > corridor) continue
    if (!best || distance < best.distance) best = { segment, distance }
  }
  return best
}

/**
 * Resolves road ownership from recorded GIS segments only. Coordinates never
 * decide an authority by themselves: without a verified segment the report is
 * left 'unverified'/'ambiguous' and queued for a human ownership check.
 */
export async function routeReportLocation(
  admin: AdminClient,
  input: { latitude: number; longitude: number; roadSegmentId?: string | null },
): Promise<RoutedOwnership> {
  const { latitude, longitude } = input

  const { data: allSegments } = await admin
    .from('road_segments')
    .select(
      'id, name, road_code, authority_id, department_id, maintenance_zone_id, ownership_verified, is_active, start_lat, start_lng, end_lat, end_lng, corridor_radius_m',
    )
    .eq('is_active', true)

  const segments = (allSegments ?? []) as SegmentRecord[]
  const byId = new Map(segments.map((segment) => [segment.id, segment]))

  // The reporter picked a road: trust it only when its ownership is verified.
  if (input.roadSegmentId) {
    const chosen = byId.get(input.roadSegmentId)
    if (chosen) {
      if (chosen.ownership_verified && chosen.authority_id) {
        return {
          segmentId: chosen.id,
          authorityId: chosen.authority_id,
          departmentId: chosen.department_id,
          zoneId: chosen.maintenance_zone_id,
          ownershipStatus: 'verified',
          reason: `Reporter selected ${chosen.name}, whose ownership record is verified.`,
          needsVerification: false,
        }
      }
      return {
        segmentId: chosen.id,
        authorityId: chosen.authority_id,
        departmentId: chosen.department_id,
        zoneId: chosen.maintenance_zone_id,
        ownershipStatus: 'ambiguous',
        reason: `Reporter selected ${chosen.name}, but its ownership record is not verified.`,
        needsVerification: true,
      }
    }
  }

  // Otherwise look for a segment whose recorded corridor contains the point.
  const nearest = pickSegment(latitude, longitude, segments)
  if (!nearest) {
    return {
      segmentId: null,
      authorityId: null,
      departmentId: null,
      zoneId: null,
      ownershipStatus: 'unverified',
      reason: 'No recorded road segment covers this location; ownership must be verified manually.',
      needsVerification: true,
    }
  }

  // Two different authorities with overlapping corridors: shared or ambiguous.
  const candidates = segments
    .filter((segment) => distanceToSegmentMeters(latitude, longitude, segment) <= (segment.corridor_radius_m ?? 60))
    .map((segment) => segment.authority_id)
  const distinctAuthorities = new Set(candidates.filter(Boolean))

  if (distinctAuthorities.size > 1) {
    return {
      segmentId: nearest.segment.id,
      authorityId: null,
      departmentId: null,
      zoneId: nearest.segment.maintenance_zone_id,
      ownershipStatus: 'ambiguous',
      reason: `${distinctAuthorities.size} authorities have segments within the corridor (${nearest.segment.name} is nearest).`,
      needsVerification: true,
    }
  }

  if (!nearest.segment.ownership_verified || !nearest.segment.authority_id) {
    return {
      segmentId: nearest.segment.id,
      authorityId: nearest.segment.authority_id,
      departmentId: nearest.segment.department_id,
      zoneId: nearest.segment.maintenance_zone_id,
      ownershipStatus: 'ambiguous',
      reason: `Nearest segment ${nearest.segment.name} (${Math.round(nearest.distance)} m away) has unverified ownership.`,
      needsVerification: true,
    }
  }

  return {
    segmentId: nearest.segment.id,
    authorityId: nearest.segment.authority_id,
    departmentId: nearest.segment.department_id,
    zoneId: nearest.segment.maintenance_zone_id,
    ownershipStatus: 'verified',
    reason: `Matched ${nearest.segment.name} (${Math.round(nearest.distance)} m away) with a verified ownership record.`,
    needsVerification: false,
  }
}

export { bboxDelta, haversineMeters }
