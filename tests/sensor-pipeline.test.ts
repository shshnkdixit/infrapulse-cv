import { describe, expect, it } from 'vitest'
import {
  SENSOR_MIN_CONFIDENCE,
  verifySensorEvent,
  type SensorEventRow,
} from '@/lib/sensor/pipeline'
import { hammingDistance, nearestHash } from '@/lib/ai/phash'

function event(overrides: Partial<SensorEventRow> = {}): SensorEventRow {
  return {
    id: 'evt-1',
    device_id: 'dev-1',
    user_id: 'user-1',
    session_id: null,
    client_event_id: 'client-evt-1',
    detected_at: '2026-12-30T10:00:00.000Z',
    latitude: 26.46,
    longitude: 80.34,
    gps_accuracy_m: 12,
    speed_mps: 9,
    classification: 'pothole',
    confidence: 0.8,
    severity: 'medium',
    peak_accel_mps2: 14,
    peak_gyro_rads: 1.2,
    model_version: 'sensor-tflite-v1',
    verification_status: 'pending',
    verification_reason: null,
    corroboration_count: 0,
    report_id: null,
    ...overrides,
  }
}

function mockAdmin(data: { sensor_events?: unknown[]; road_reports?: unknown[] }) {
  return {
    from: (table: string) => {
      const builder = {
        select: () => builder,
        neq: () => builder,
        in: () => builder,
        gte: () => builder,
        lte: () => builder,
        eq: () => builder,
        not: () => builder,
        limit: () => builder,
        then: (resolve: (value: { data: unknown[] }) => void) =>
          resolve({ data: (table === 'road_reports' ? data.road_reports : data.sensor_events) ?? [] }),
      }
      return builder
    },
  }
}

describe('verifySensorEvent', () => {
  it('rejects speed breakers, poor GPS and low-confidence events', async () => {
    const admin = mockAdmin({}) as never
    expect((await verifySensorEvent(admin, event({ classification: 'speed_breaker' }))).status).toBe('rejected')
    expect((await verifySensorEvent(admin, event({ gps_accuracy_m: 500 }))).status).toBe('rejected')
    expect(
      (await verifySensorEvent(admin, event({ confidence: SENSOR_MIN_CONFIDENCE - 0.05 }))).status,
    ).toBe('rejected')
  })

  it('sends unknown classifications to human review', async () => {
    const result = await verifySensorEvent(mockAdmin({}) as never, event({ classification: 'unknown' }))
    expect(result.status).toBe('review_required')
  })

  it('keeps a single uncorroborated detection pending (not actionable)', async () => {
    const result = await verifySensorEvent(mockAdmin({}) as never, event())
    expect(result.status).toBe('pending')
    expect(result.matchingReportId).toBeNull()
  })

  it('marks moderate-confidence single events for review', async () => {
    const result = await verifySensorEvent(mockAdmin({}) as never, event({ confidence: 0.5 }))
    expect(result.status).toBe('review_required')
  })

  it('corroborates an event when two other nearby events exist', async () => {
    const nearby = [
      { id: 'evt-2', latitude: 26.4601, longitude: 80.3401 },
      { id: 'evt-3', latitude: 26.4602, longitude: 80.3402 },
    ]
    const result = await verifySensorEvent(mockAdmin({ sensor_events: nearby }) as never, event())
    expect(result.status).toBe('corroborated')
    expect(result.corroborationCount).toBe(2)
  })

  it('corroborates against an existing open complaint nearby', async () => {
    const reports = [{ id: 'report-1', complaint_id: 'IP-000001', latitude: 26.46005, longitude: 80.34005 }]
    const result = await verifySensorEvent(mockAdmin({ road_reports: reports }) as never, event())
    expect(result.status).toBe('corroborated')
    expect(result.matchingReportId).toBe('report-1')
  })
})

describe('perceptual hash helpers', () => {
  it('computes hamming distance between 64-bit hex hashes', () => {
    expect(hammingDistance('0000000000000000', '0000000000000000')).toBe(0)
    expect(hammingDistance('0000000000000000', 'ffffffffffffffff')).toBe(64)
    expect(hammingDistance('0000000000000000', '000000000000000f')).toBe(4)
  })

  it('finds the nearest archived hash', () => {
    const archive = [
      { hash: 'ffffffffffffffff', evidenceId: 'far', reportId: 'r-far' },
      { hash: '0000000000000001', evidenceId: 'near', reportId: 'r-near' },
    ]
    const match = nearestHash('0000000000000000', archive)
    expect(match?.evidenceId).toBe('near')
    expect(match?.distance).toBe(1)
  })

  it('returns null for an empty archive', () => {
    expect(nearestHash('0000000000000000', [])).toBeNull()
  })
})
