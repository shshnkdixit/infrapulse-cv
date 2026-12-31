import type { Category, Severity } from '@/lib/domain'
import type { ServiceImageSignals } from '@/lib/ai/service'

export type VerificationCheck = {
  id: string
  label: string
  status: 'pass' | 'warn' | 'fail' | 'skipped'
  detail: string
}

export type NearDuplicateMatch = {
  distance: number
  evidenceId: string | null
  reportId: string | null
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
  /** Nearest perceptual-hash match in the evidence archive, if any. */
  nearDuplicate?: NearDuplicateMatch | null
  /** Advisory forensic signals from the AI service. Never proof on their own. */
  imageSignals?: ServiceImageSignals | null
  /** Drive Mode sensor events within 75 m in the last 30 days. */
  sensorCorroborationCount?: number
  /** Other open complaints for the same category within 75 m. */
  communityCorroborationCount?: number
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

/**
 * Multi-signal authenticity scoring. The output is an explainable risk score
 * for human reviewers: it never rejects a complaint on its own, and an
 * AI-generated-image indicator (or any single signal) is never treated as proof.
 */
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

  // Perceptual near-duplicate: catches re-saved, resized or re-compressed copies.
  const near = input.nearDuplicate ?? null
  if (near && near.distance <= 6) {
    suspicion += 35
    checks.push({
      id: 'near_duplicate',
      label: 'Reused image',
      status: 'fail',
      detail: `This photo closely matches an image already in the archive (visual difference ${near.distance}/64). It may be a re-saved or resized copy.`,
    })
  } else if (near && near.distance <= 12) {
    suspicion += 12
    checks.push({
      id: 'near_duplicate',
      label: 'Reused image',
      status: 'warn',
      detail: `This photo looks visually similar to an archived image (visual difference ${near.distance}/64). Could be the same damage reported twice.`,
    })
  } else {
    checks.push({
      id: 'near_duplicate',
      label: 'Reused image',
      status: near ? 'pass' : 'skipped',
      detail: near
        ? 'No visually similar photo was found in the evidence archive.'
        : 'Perceptual comparison was not available for this upload.',
    })
  }

  if (!input.capturedAt) {
    suspicion += 8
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

  // Metadata consistency: advisory only. Gallery uploads and web images often lack EXIF.
  const signals = input.imageSignals ?? null
  if (!signals) {
    checks.push({
      id: 'metadata',
      label: 'Image metadata',
      status: 'skipped',
      detail: 'Image metadata was not available for this upload.',
    })
  } else {
    const generatorFlags = signals.software_flags.filter((flag) => flag.includes('AI image generator'))
    const editorFlags = signals.software_flags.filter((flag) => flag.includes('editor'))

    if (generatorFlags.length > 0) {
      // Strong enough to reach the review queue on its own, but still only a
      // flag: a human decides and nothing is rejected automatically.
      suspicion += 45
      checks.push({
        id: 'metadata',
        label: 'Image metadata',
        status: 'fail',
        detail: `Metadata names an image generator (${signals.exif_software}). This alone does not prove the photo is fake — a reviewer must check it.`,
      })
    } else if (signals.looks_like_screenshot) {
      suspicion += 15
      checks.push({
        id: 'metadata',
        label: 'Image metadata',
        status: 'warn',
        detail: 'The image looks like a screenshot rather than a camera photo. Ask for the original.',
      })
    } else if (editorFlags.length > 0) {
      suspicion += 10
      checks.push({
        id: 'metadata',
        label: 'Image metadata',
        status: 'warn',
        detail: `Metadata names an image editor (${signals.exif_software}); the photo may have been retouched.`,
      })
    } else if (!signals.exif_present) {
      suspicion += 5
      checks.push({
        id: 'metadata',
        label: 'Image metadata',
        status: 'warn',
        detail: 'No EXIF metadata was found. Common for gallery and web images, so treated as a weak signal.',
      })
    } else {
      checks.push({
        id: 'metadata',
        label: 'Image metadata',
        status: 'pass',
        detail: `Camera metadata is present${signals.exif_camera_make ? ` (${signals.exif_camera_make})` : ''}.`,
      })
    }

    if (signals.blur_laplacian > 0 && signals.blur_laplacian < 8) {
      suspicion += 5
      checks.push({
        id: 'image_quality',
        label: 'Image clarity',
        status: 'warn',
        detail: 'The photo is very blurry, which makes damage verification harder.',
      })
    }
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

  // Drive Mode sensor events are independent evidence collected without the camera.
  const sensorCount = input.sensorCorroborationCount ?? 0
  if (sensorCount > 0) {
    suspicion = Math.max(0, suspicion - 10)
    checks.push({
      id: 'sensor_corroboration',
      label: 'Sensor corroboration',
      status: 'pass',
      detail: `${sensorCount} Drive Mode sensor event${sensorCount === 1 ? '' : 's'} detected near this location recently.`,
    })
  } else {
    checks.push({
      id: 'sensor_corroboration',
      label: 'Sensor corroboration',
      status: 'skipped',
      detail: 'No Drive Mode sensor events near this location.',
    })
  }

  const communityCount = input.communityCorroborationCount ?? 0
  if (communityCount > 0) {
    suspicion = Math.max(0, suspicion - 10)
    checks.push({
      id: 'community_corroboration',
      label: 'Community corroboration',
      status: 'pass',
      detail: `${communityCount} other open complaint${communityCount === 1 ? '' : 's'} for the same damage nearby.`,
    })
  } else {
    checks.push({
      id: 'community_corroboration',
      label: 'Community corroboration',
      status: 'skipped',
      detail: 'No other open complaints for the same damage nearby.',
    })
  }

  const suspicionScore = Math.max(0, Math.min(100, suspicion))
  const authenticityScore = Math.max(0, 100 - suspicionScore)
  const isSuspicious = suspicionScore >= 45
  const reasons = checks
    .filter((check) => check.status === 'fail' || check.status === 'warn')
    .map((check) => check.detail)

  return {
    authenticityScore,
    suspicionScore,
    duplicateDetected: input.exactDuplicate || Boolean(near && near.distance <= 6),
    isSuspicious,
    suspiciousReason: isSuspicious
      ? reasons.slice(0, 4).join(' ') || 'Multiple authenticity warnings.'
      : null,
    checks,
  }
}
