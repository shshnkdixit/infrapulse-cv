import 'server-only'
import { analyzeDamagePhoto, type DamageAnalysis } from '@/lib/ai/detect'
import { predictWithService, type ServiceDetection, type ServiceImageSignals } from '@/lib/ai/service'
import { computePerceptualHash } from '@/lib/ai/phash'

export type PhotoAnalysis = {
  /** Structured damage judgement, or null when no classifier could run. */
  analysis: DamageAnalysis | null
  /** True when a detection backend actually ran, even if it found nothing. */
  ran: boolean
  provider: 'ai-service' | 'vercel-ai-gateway' | null
  modelVersion: string | null
  boundingBoxes: ServiceDetection[] | null
  signals: ServiceImageSignals | null
  perceptualHash: string | null
  notes: string[]
}

/**
 * Runs the configured damage-detection backend on one evidence photo.
 * Order: self-hosted YOLO service (when AI_SERVICE_URL is set and a model is
 * loaded) -> AI Gateway vision model -> nothing. No synthetic results.
 */
export async function analyzeEvidencePhoto(photo: {
  bytes: Uint8Array
  mediaType: string
  fileName?: string
}): Promise<PhotoAnalysis> {
  const [perceptualHash, prediction] = await Promise.all([
    computePerceptualHash(photo.bytes),
    predictWithService(photo),
  ])

  if (prediction) {
    const primary = prediction.primary
    const analysis: DamageAnalysis | null = primary
      ? {
          road_scene: true,
          damage_visible: true,
          category: primary.category,
          severity: primary.severity,
          confidence: primary.confidence,
          reasoning: `YOLO detector (${prediction.model_version}) found ${primary.raw_label} covering ${(primary.area_ratio * 100).toFixed(1)}% of the frame; severity ${primary.severity} from bounding-box area.`,
          safety_risk: null,
        }
      : null

    return {
      analysis,
      ran: true,
      provider: 'ai-service',
      modelVersion: prediction.model_version,
      boundingBoxes: prediction.detections,
      signals: prediction.image_signals,
      perceptualHash,
      notes: primary ? [] : ['No supported damage class exceeded the detector confidence threshold.'],
    }
  }

  const gateway = await analyzeDamagePhoto({ bytes: photo.bytes, mediaType: photo.mediaType })
  return {
    analysis: gateway,
    ran: Boolean(gateway),
    provider: gateway ? 'vercel-ai-gateway' : null,
    modelVersion: gateway ? 'google/gemini-3.5-flash-lite' : null,
    boundingBoxes: null,
    signals: null,
    perceptualHash,
    notes: [],
  }
}
