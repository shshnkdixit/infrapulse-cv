import type { Category, Severity } from '@/lib/domain'

export type VerificationCheck = {
  id: string
  label: string
  status: 'pass' | 'warn' | 'fail' | 'skipped'
  detail: string
}

export type VerificationInput = {
  analysis: {
    road_scene: boolean
    damage_visible: boolean
    category: Category
    severity: Severity
    confidence: number
    reasoning: string
  } | null
  claimedCategory: Category
  claimedSeverity: Severity
  exactDuplicate: boolean
  capturedAt: string | null
  reportedAt: string
  hasCoordinates: boolean
  gpsDistanceMeters: number | null
}

export type VerificationResult = {
  authenticityScore: number
  suspicionScore: number
  duplicateDetected: boolean
  isSuspicious: boolean
  suspiciousReason: string | null
  checks: VerificationCheck[]
}

const DAY_MS = 24 * 60 * 60 * 1000

export function assessEvidence(input: VerificationInput): VerificationResult {
  const checks: VerificationCheck[] = []
  let suspicion = 0

  if (input.exactDuplicate) {
    suspicion += 45
    checks.push({
      id: 'duplicate',
      label: 'Duplicate image',
      status: 'fail',
      detail: 'An identical photo (same file hash) is already attached to another complaint.',
    })
  } else {
    checks.push({
      id: 'duplicate',
      label: 'Duplicate image',
      status: 'pass',
      detail: 'No identical photo exists in the evidence archive.',
    })
  }

  if (!input.capturedAt) {
    suspicion += 10
    checks.push({
      id: 'capture_time',
      label: 'Capture time',
      status: 'warn',
      detail: 'The photo did not include a capture timestamp, so freshness cannot be confirmed.',
    })
  } else {
    const captured = new Date(input.capturedAt).getTime()
    const reported = new Date(input.reportedAt).getTime()
    const aheadBy = captured - reported
    const ageDays = (reported - captured) / DAY_MS

    if (aheadBy > 5 * 60 * 1000) {
      suspicion += 25
      checks.push({
        id: 'capture_time',
        label: 'Capture time',
        status: 'fail',
        detail: 'The photo timestamp is later than the complaint submission time.',
      })
    } else if (ageDays > 30) {
      suspicion += 15
      checks.push({
        id: 'capture_time',
        label: 'Capture time',
        status: 'warn',
        detail: `The photo was captured about ${Math.round(ageDays)} days before it was reported.`,
      })
    } else {
      checks.push({
        id: 'capture_time',
        label: 'Capture time',
        status: 'pass',
        detail: 'The photo was captured close to the time it was reported.',
      })
    }
  }

  if (!input.hasCoordinates) {
    checks.push({
      id: 'location',
      label: 'Location match',
      status: 'skipped',
      detail: 'No camera coordinates were provided to compare with the reported location.',
    })
  } else if (input.gpsDistanceMeters !== null && input.gpsDistanceMeters > 500) {
    suspicion += 30
    checks.push({
      id: 'location',
      label: 'Location match',
      status: 'fail',
      detail: `The camera location is about ${Math.round(input.gpsDistanceMeters)} m away from the reported spot.`,
    })
  } else {
    checks.push({
      id: 'location',
      label: 'Location match',
      status: 'pass',
      detail: 'Camera coordinates sit within 500 m of the reported location.',
    })
  }

  if (!input.analysis) {
    checks.push({
      id: 'ai',
      label: 'Damage detection',
      status: 'skipped',
      detail: 'Automated damage detection could not run for this photo. A reviewer will check it.',
    })
  } else {
    const { analysis } = input

    if (!analysis.road_scene) {
      suspicion += 40
      checks.push({
        id: 'scene',
        label: 'Road scene',
        status: 'fail',
        detail: 'The photo does not appear to show a road surface.',
      })
    } else {
      checks.push({
        id: 'scene',
        label: 'Road scene',
        status: 'pass',
        detail: 'A road or street surface is visible in the photo.',
      })
    }

    if (!analysis.damage_visible) {
      suspicion += 30
      checks.push({
        id: 'damage',
        label: 'Visible damage',
        status: 'fail',
        detail: 'No clear road damage could be seen in the photo.',
      })
    } else {
      checks.push({
        id: 'damage',
        label: 'Visible damage',
        status: 'pass',
        detail: `Detected ${analysis.category.replaceAll('_', ' ')} at ${analysis.severity} severity.`,
      })
    }

    if (analysis.confidence < 0.5) {
      suspicion += 10
    }

    const matchesClaim =
      analysis.category === input.claimedCategory || analysis.severity === input.claimedSeverity
    if (!matchesClaim) {
      suspicion += 15
      checks.push({
        id: 'classification',
        label: 'Matches the complaint',
        status: 'warn',
        detail: 'The detected damage does not match the category or severity chosen by the reporter.',
      })
    } else {
      checks.push({
        id: 'classification',
        label: 'Matches the complaint',
        status: 'pass',
        detail: 'The detected damage matches what the reporter described.',
      })
    }
  }

  const suspicionScore = Math.min(100, suspicion)
  const authenticityScore = Math.max(0, 100 - suspicionScore)
  const isSuspicious = suspicionScore >= 45
  const reasons = checks.filter((check) => check.status === 'fail').map((check) => check.detail)

  return {
    authenticityScore,
    suspicionScore,
    duplicateDetected: input.exactDuplicate,
    isSuspicious,
    suspiciousReason: isSuspicious ? reasons.join(' ') || 'Multiple authenticity warnings.' : null,
    checks,
  }
}
