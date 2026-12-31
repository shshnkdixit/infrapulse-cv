import { describe, expect, it } from 'vitest'
import {
  distanceToSegmentMeters,
  pickSegment,
  routeReportLocation,
  type SegmentRecord,
} from '@/lib/routing'

function segment(overrides: Partial<SegmentRecord>): SegmentRecord {
  return {
    id: 'seg-1',
    name: 'The Mall Road',
    road_code: 'KMC-MALL',
    authority_id: 'auth-kmc',
    department_id: 'dept-rb',
    maintenance_zone_id: 'zone-1',
    ownership_verified: true,
    is_active: true,
    start_lat: 26.46,
    start_lng: 80.34,
    end_lat: 26.466,
    end_lng: 80.352,
    corridor_radius_m: 70,
    ...overrides,
  }
}

function mockAdmin(segments: SegmentRecord[]) {
  return {
    from: () => ({
      select: () => ({
        eq: async () => ({ data: segments }),
      }),
    }),
  }
}

describe('distanceToSegmentMeters', () => {
  it('is ~0 for a point on the segment line', () => {
    const seg = segment({})
    const distance = distanceToSegmentMeters(26.463, 80.346, seg)
    expect(distance).toBeLessThan(5)
  })

  it('is large for a point far away', () => {
    const seg = segment({})
    const distance = distanceToSegmentMeters(26.5, 80.4, seg)
    expect(distance).toBeGreaterThan(5000)
  })

  it('returns infinity when the segment has no coordinates', () => {
    const seg = segment({ start_lat: null, start_lng: null, end_lat: null, end_lng: null })
    expect(distanceToSegmentMeters(26.46, 80.34, seg)).toBe(Number.POSITIVE_INFINITY)
  })
})

describe('pickSegment', () => {
  it('picks a segment whose corridor covers the point', () => {
    const result = pickSegment(26.463, 80.346, [segment({})])
    expect(result?.segment.id).toBe('seg-1')
  })

  it('ignores points outside the corridor and inactive segments', () => {
    expect(pickSegment(26.48, 80.38, [segment({})])).toBeNull()
    expect(pickSegment(26.463, 80.346, [segment({ is_active: false })])).toBeNull()
  })
})

describe('routeReportLocation', () => {
  it('routes to the verified authority when a corridor matches a verified segment', async () => {
    const result = await routeReportLocation(mockAdmin([segment({})]) as never, {
      latitude: 26.463,
      longitude: 80.346,
    })
    expect(result.ownershipStatus).toBe('verified')
    expect(result.authorityId).toBe('auth-kmc')
    expect(result.needsVerification).toBe(false)
  })

  it('never assigns an authority when no recorded segment covers the point', async () => {
    const result = await routeReportLocation(mockAdmin([segment({})]) as never, {
      latitude: 26.9,
      longitude: 80.9,
    })
    expect(result.ownershipStatus).toBe('unverified')
    expect(result.authorityId).toBeNull()
    expect(result.needsVerification).toBe(true)
  })

  it('queues ambiguous ownership when two authorities overlap', async () => {
    const overlapping = [
      segment({}),
      segment({ id: 'seg-2', name: 'PWD Road', authority_id: 'auth-pwd', corridor_radius_m: 90 }),
    ]
    const result = await routeReportLocation(mockAdmin(overlapping) as never, {
      latitude: 26.463,
      longitude: 80.346,
    })
    expect(result.ownershipStatus).toBe('ambiguous')
    expect(result.authorityId).toBeNull()
    expect(result.needsVerification).toBe(true)
  })

  it('queues a reporter-selected segment whose ownership is not verified', async () => {
    const unverified = [segment({ ownership_verified: false })]
    const result = await routeReportLocation(mockAdmin(unverified) as never, {
      latitude: 26.463,
      longitude: 80.346,
      roadSegmentId: 'seg-1',
    })
    expect(result.ownershipStatus).toBe('ambiguous')
    expect(result.needsVerification).toBe(true)
  })

  it('trusts a reporter-selected segment only when ownership is verified', async () => {
    const result = await routeReportLocation(mockAdmin([segment({})]) as never, {
      latitude: 26.9,
      longitude: 80.9,
      roadSegmentId: 'seg-1',
    })
    expect(result.ownershipStatus).toBe('verified')
    expect(result.authorityId).toBe('auth-kmc')
  })
})
