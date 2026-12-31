import { describe, expect, it } from 'vitest'
import { assessEvidence, type VerificationInput } from '@/lib/ai/verify'

const reportedAt = '2026-12-31T10:00:00.000Z'
const capturedAt = '2026-12-31T09:50:00.000Z'

function baseInput(overrides: Partial<VerificationInput> = {}): VerificationInput {
  return {
    analysis: {
      road_scene: true,
      damage_visible: true,
      category: 'pothole',
      severity: 'medium',
      confidence: 0.8,
      reasoning: 'A pothole is visible on the road.',
    },
    claimedCategory: 'pothole',
    claimedSeverity: 'medium',
    exactDuplicate: false,
    capturedAt,
    reportedAt,
    hasCoordinates: false,
    gpsDistanceMeters: null,
    ...overrides,
  }
}

describe('assessEvidence', () => {
  it('gives a clean complaint a low suspicion score', () => {
    const result = assessEvidence(baseInput())
    expect(result.isSuspicious).toBe(false)
    expect(result.suspicionScore).toBeLessThan(45)
    expect(result.duplicateDetected).toBe(false)
  })

  it('flags an exact duplicate photo', () => {
    const result = assessEvidence(baseInput({ exactDuplicate: true }))
    expect(result.duplicateDetected).toBe(true)
    expect(result.isSuspicious).toBe(true)
    expect(result.checks.find((check) => check.id === 'duplicate')?.status).toBe('fail')
  })

  it('treats a near-duplicate hash as a fail and a similar hash as a warning', () => {
    const near = assessEvidence(
      baseInput({ nearDuplicate: { distance: 4, evidenceId: 'e1', reportId: 'r1' } }),
    )
    expect(near.checks.find((check) => check.id === 'near_duplicate')?.status).toBe('fail')
    expect(near.duplicateDetected).toBe(true)

    const similar = assessEvidence(
      baseInput({ nearDuplicate: { distance: 10, evidenceId: 'e1', reportId: 'r1' } }),
    )
    expect(similar.checks.find((check) => check.id === 'near_duplicate')?.status).toBe('warn')
    expect(similar.duplicateDetected).toBe(false)
  })

  it('flags a camera timestamp later than the submission', () => {
    const result = assessEvidence(baseInput({ capturedAt: '2026-12-31T10:30:00.000Z' }))
    expect(result.checks.find((check) => check.id === 'capture_time')?.status).toBe('fail')
  })

  it('flags a large GPS mismatch', () => {
    const result = assessEvidence(baseInput({ hasCoordinates: true, gpsDistanceMeters: 1200 }))
    expect(result.checks.find((check) => check.id === 'location')?.status).toBe('fail')
  })

  it('treats an AI-generator metadata tag as suspicious but advisory, never an automatic rejection', () => {
    const result = assessEvidence(
      baseInput({
        imageSignals: {
          width: 1024,
          height: 768,
          bytes: 123_456,
          media_type: 'image/jpeg',
          exif_present: true,
          exif_camera_make: null,
          exif_camera_model: null,
          exif_software: 'Midjourney',
          exif_datetime: null,
          gps_present: false,
          blur_laplacian: 40,
          mean_brightness: 0.5,
          edge_density: 0.1,
          looks_like_screenshot: false,
          software_flags: ['AI image generator tag'],
        },
      }),
    )
    expect(result.isSuspicious).toBe(true)
    expect(result.checks.find((check) => check.id === 'metadata')?.status).toBe('fail')
    // The engine only produces a review score; it has no "rejected" outcome.
    expect(result.suspiciousReason).toBeTruthy()
    expect(result.authenticityScore).toBe(100 - result.suspicionScore)
  })

  it('reduces suspicion when sensor events corroborate the location', () => {
    const without = assessEvidence(baseInput({ exactDuplicate: true }))
    const withSensor = assessEvidence(
      baseInput({ exactDuplicate: true, sensorCorroborationCount: 3, communityCorroborationCount: 2 }),
    )
    expect(withSensor.suspicionScore).toBeLessThan(without.suspicionScore)
    expect(withSensor.checks.find((check) => check.id === 'sensor_corroboration')?.status).toBe('pass')
  })

  it('flags a photo with no road scene or no visible damage', () => {
    const result = assessEvidence(
      baseInput({
        analysis: {
          road_scene: false,
          damage_visible: false,
          category: 'other_hazard',
          severity: 'low',
          confidence: 0.9,
          reasoning: 'Indoor scene.',
        },
      }),
    )
    expect(result.checks.find((check) => check.id === 'scene')?.status).toBe('fail')
    expect(result.checks.find((check) => check.id === 'damage')?.status).toBe('fail')
    expect(result.isSuspicious).toBe(true)
  })

  it('clamps scores to 0..100', () => {
    const result = assessEvidence(
      baseInput({
        exactDuplicate: true,
        capturedAt: '2026-12-31T11:00:00.000Z',
        hasCoordinates: true,
        gpsDistanceMeters: 5000,
        nearDuplicate: { distance: 1, evidenceId: 'e', reportId: 'r' },
        analysis: {
          road_scene: false,
          damage_visible: false,
          category: 'other_hazard',
          severity: 'low',
          confidence: 0.1,
          reasoning: 'x',
        },
      }),
    )
    expect(result.suspicionScore).toBe(100)
    expect(result.authenticityScore).toBe(0)
  })
})
