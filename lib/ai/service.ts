import 'server-only'
import type { Category, Severity } from '@/lib/domain'

export type ServiceBoundingBox = {
  x_min: number
  y_min: number
  x_max: number
  y_max: number
}

export type ServiceDetection = {
  category: Category
  raw_label: string
  confidence: number
  bbox: ServiceBoundingBox
  area_ratio: number
  severity: Severity
  severity_basis: string
}

export type ServiceImageSignals = {
  width: number
  height: number
  bytes: number
  media_type: string
  exif_present: boolean
  exif_camera_make: string | null
  exif_camera_model: string | null
  exif_software: string | null
  exif_datetime: string | null
  gps_present: boolean
  blur_laplacian: number
  mean_brightness: number
  edge_density: number
  looks_like_screenshot: boolean
  software_flags: string[]
}

export type ServicePrediction = {
  model_loaded: boolean
  model_version: string | null
  severity_model: 'heuristic'
  detections: ServiceDetection[]
  primary: ServiceDetection | null
  image_signals: ServiceImageSignals
  inference_ms: number
  notes: string[]
}

export type ServiceHealth = {
  configured: boolean
  reachable: boolean
  model_loaded: boolean
  model_version: string | null
  dataset: string | null
  service_version: string | null
  detail: string | null
}

export function isAiServiceConfigured() {
  return Boolean(process.env.AI_SERVICE_URL)
}

function baseUrl() {
  return (process.env.AI_SERVICE_URL ?? '').replace(/\/+$/, '')
}

/** Sprinkles the optional shared secret when AI_SERVICE_TOKEN is configured. */
function serviceHeaders(): Record<string, string> {
  const token = process.env.AI_SERVICE_TOKEN
  return token ? { Authorization: `Bearer ${token}` } : {}
}

/**
 * Calls the FastAPI road-damage service. Returns null when the service is not
 * configured, unreachable, or has no trained weights loaded. A null result
 * always means "could not run", never "no damage".
 */
export async function predictWithService(photo: {
  bytes: Uint8Array
  mediaType: string
  fileName?: string
}): Promise<ServicePrediction | null> {
  if (!isAiServiceConfigured()) return null

  try {
    const form = new FormData()
    const buffer = new ArrayBuffer(photo.bytes.byteLength)
    new Uint8Array(buffer).set(photo.bytes)
    form.append('image', new Blob([buffer], { type: photo.mediaType }), photo.fileName || 'evidence.jpg')
    if (photo.fileName) form.append('file_name', photo.fileName)

    const response = await fetch(`${baseUrl()}/predict`, {
      method: 'POST',
      body: form,
      headers: serviceHeaders(),
      signal: AbortSignal.timeout(25_000),
      cache: 'no-store',
    })

    if (!response.ok) {
      console.log('[v0] ai service predict failed:', response.status)
      return null
    }

    const data = (await response.json()) as ServicePrediction
    if (!data.model_loaded) return null
    return data
  } catch (error) {
    console.log('[v0] ai service unreachable:', error instanceof Error ? error.message : error)
    return null
  }
}

export async function getAiServiceHealth(): Promise<ServiceHealth> {
  if (!isAiServiceConfigured()) {
    return {
      configured: false,
      reachable: false,
      model_loaded: false,
      model_version: null,
      dataset: null,
      service_version: null,
      detail: 'AI_SERVICE_URL is not configured; the vision gateway is used as a fallback.',
    }
  }

  try {
    const response = await fetch(`${baseUrl()}/health`, {
      headers: serviceHeaders(),
      signal: AbortSignal.timeout(6_000),
      cache: 'no-store',
    })
    if (!response.ok) {
      return {
        configured: true,
        reachable: false,
        model_loaded: false,
        model_version: null,
        dataset: null,
        service_version: null,
        detail: `Service answered ${response.status}`,
      }
    }
    const data = (await response.json()) as {
      status?: string
      service_version?: string
      model_loaded?: boolean
      model_version?: string | null
      dataset?: string | null
    }
    return {
      configured: true,
      reachable: true,
      model_loaded: Boolean(data.model_loaded),
      model_version: data.model_version ?? null,
      dataset: data.dataset ?? null,
      service_version: data.service_version ?? null,
      detail: data.model_loaded
        ? null
        : 'Service is reachable but has no trained weights loaded (503 model_not_loaded).',
    }
  } catch (error) {
    return {
      configured: true,
      reachable: false,
      model_loaded: false,
      model_version: null,
      dataset: null,
      service_version: null,
      detail: error instanceof Error ? error.message : 'Service unreachable',
    }
  }
}
