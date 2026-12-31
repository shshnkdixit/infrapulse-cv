import 'server-only'
import sharp from 'sharp'
import { analyzeDamagePhoto, isGatewayConfigured, type DamageAnalysis } from '@/lib/ai/detect'
import { isAiServiceConfigured, predictWithService, type ServiceDetection, type ServiceImageSignals } from '@/lib/ai/service'
import { computePerceptualHash } from '@/lib/ai/phash'

export type PhotoAnalysis = {
  /** Structured damage judgement, or null when no classifier could run. */
  analysis: DamageAnalysis | null
  /** True when a detection backend actually ran, even if it found nothing. */
  ran: boolean
  /** True when at least one detection backend is configured in this runtime. */
  configured: boolean
  provider: 'ai-service' | 'vercel-ai-gateway' | null
  modelVersion: string | null
  boundingBoxes: ServiceDetection[] | null
  signals: ServiceImageSignals | null
  perceptualHash: string | null
  notes: string[]
}

/**
 * HEIC/HEIF uploads are accepted from iPhones but most models cannot decode
 * them. Convert to JPEG for analysis only; the original file stays untouched.
 */
async function normalizeForModels(bytes: Uint8Array, mediaType: string) {
  const normalizedType = mediaType.toLowerCase()
  if (normalizedType !== 'image/heic' && normalizedType !== 'image/heif') {
    return { bytes, mediaType }
  }
  try {
    const converted = await sharp(Buffer.from(bytes)).rotate().jpeg({ quality: 88 }).toBuffer()
    return { bytes: new Uint8Array(converted), mediaType: 'image/jpeg' }
  } catch (error) {
    console.log('[v0] heic conversion failed:', error instanceof Error ? error.message : error)
    return null
  }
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
  const configured = isAiServiceConfigured() || isGatewayConfigured()
  const usable = await normalizeForModels(photo.bytes, photo.mediaType)

  const [perceptualHash, prediction] = await Promise.all([
    computePerceptualHash(photo.bytes),
    usable ? predictWithService({ ...photo, bytes: usable.bytes, mediaType: usable.mediaType }) : Promise.resolve(null),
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
      configured: true,
      provider: 'ai-service',
      modelVersion: prediction.model_version,
      boundingBoxes: prediction.detections,
      signals: prediction.image_signals,
      perceptualHash,
      notes: primary ? [] : ['No supported damage class exceeded the detector confidence threshold.'],
    }
  }

  if (!usable) {
    return {
      analysis: null,
      ran: false,
      configured,
      provider: null,
      modelVersion: null,
      boundingBoxes: null,
      signals: null,
      perceptualHash,
      notes: ['The image could not be decoded for automated analysis.'],
    }
  }

  const gateway = await analyzeDamagePhoto({ bytes: usable.bytes, mediaType: usable.mediaType })
  return {
    analysis: gateway,
    ran: Boolean(gateway),
    configured,
    provider: gateway ? 'vercel-ai-gateway' : null,
    modelVersion: gateway ? 'google/gemini-3.5-flash-lite' : null,
    boundingBoxes: null,
    signals: null,
    perceptualHash,
    notes: [],
  }
}
