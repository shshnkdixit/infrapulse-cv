import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getAiServiceHealth, predictWithService } from '@/lib/ai/service'

const originalUrl = process.env.AI_SERVICE_URL
const originalToken = process.env.AI_SERVICE_TOKEN
const fetchMock = vi.fn()

const signals = {
  width: 640,
  height: 480,
  bytes: 3,
  media_type: 'image/jpeg',
  exif_present: false,
  exif_camera_make: null,
  exif_camera_model: null,
  exif_software: null,
  exif_datetime: null,
  gps_present: false,
  blur_laplacian: 1,
  mean_brightness: 0.5,
  edge_density: 0.1,
  looks_like_screenshot: false,
  software_flags: [],
}

const prediction = {
  model_loaded: true,
  model_version: 'rdd2022-yolov8s-v1',
  severity_model: 'heuristic',
  detections: [],
  primary: null,
  image_signals: signals,
  inference_ms: 12.5,
  notes: [],
}

const photo = { bytes: new Uint8Array([1, 2, 3]), mediaType: 'image/jpeg', fileName: 'road.jpg' }

describe('predictWithService', () => {
  beforeEach(() => {
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
    process.env.AI_SERVICE_URL = 'https://ai.example.test/'
    delete process.env.AI_SERVICE_TOKEN
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    if (originalUrl === undefined) delete process.env.AI_SERVICE_URL
    else process.env.AI_SERVICE_URL = originalUrl
    if (originalToken === undefined) delete process.env.AI_SERVICE_TOKEN
    else process.env.AI_SERVICE_TOKEN = originalToken
  })

  it('returns null without calling anything when AI_SERVICE_URL is unset', async () => {
    delete process.env.AI_SERVICE_URL
    const result = await predictWithService(photo)
    expect(result).toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('posts the image to /predict and returns the service prediction', async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify(prediction), { status: 200 }))
    const result = await predictWithService(photo)
    expect(result?.model_version).toBe('rdd2022-yolov8s-v1')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('https://ai.example.test/predict')
    expect(init.method).toBe('POST')
    expect(init.headers?.Authorization).toBeUndefined()
  })

  it('sends Authorization: Bearer <AI_SERVICE_TOKEN> when configured', async () => {
    process.env.AI_SERVICE_TOKEN = 'shared-secret-value'
    fetchMock.mockResolvedValue(new Response(JSON.stringify(prediction), { status: 200 }))
    await predictWithService(photo)
    const [, init] = fetchMock.mock.calls[0]
    expect(init.headers).toEqual({ Authorization: 'Bearer shared-secret-value' })
  })

  it('returns null when the service answers 503 (model not loaded)', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ detail: 'MODEL_WEIGHTS is not configured', code: 'model_not_loaded' }), {
        status: 503,
      }),
    )
    expect(await predictWithService(photo)).toBeNull()
  })

  it('returns null when the payload says no model is loaded', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ ...prediction, model_loaded: false }), { status: 200 }),
    )
    expect(await predictWithService(photo)).toBeNull()
  })

  it('returns null when the service is unreachable', async () => {
    fetchMock.mockRejectedValue(new Error('connect ECONNREFUSED'))
    expect(await predictWithService(photo)).toBeNull()
  })
})

describe('getAiServiceHealth', () => {
  beforeEach(() => {
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
    delete process.env.AI_SERVICE_URL
    delete process.env.AI_SERVICE_TOKEN
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    if (originalUrl === undefined) delete process.env.AI_SERVICE_URL
    else process.env.AI_SERVICE_URL = originalUrl
    if (originalToken === undefined) delete process.env.AI_SERVICE_TOKEN
    else process.env.AI_SERVICE_TOKEN = originalToken
  })

  it('reports not configured when AI_SERVICE_URL is unset', async () => {
    const health = await getAiServiceHealth()
    expect(health.configured).toBe(false)
    expect(health.reachable).toBe(false)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('reports degraded when reachable without trained weights', async () => {
    process.env.AI_SERVICE_URL = 'https://ai.example.test'
    process.env.AI_SERVICE_TOKEN = 'shared-secret-value'
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          status: 'degraded',
          model_loaded: false,
          model_version: null,
          dataset: null,
          service_version: '1.0.0',
        }),
        { status: 200 },
      ),
    )
    const health = await getAiServiceHealth()
    expect(health.configured).toBe(true)
    expect(health.reachable).toBe(true)
    expect(health.model_loaded).toBe(false)
    expect(health.detail).toContain('no trained weights')
    expect(fetchMock.mock.calls[0][1].headers).toEqual({ Authorization: 'Bearer shared-secret-value' })
  })

  it('reports model loaded with its version and dataset', async () => {
    process.env.AI_SERVICE_URL = 'https://ai.example.test'
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          status: 'ok',
          model_loaded: true,
          model_version: 'rdd2022-yolov8s-v1',
          dataset: 'RDD2022 (India subset)',
          service_version: '1.0.0',
        }),
        { status: 200 },
      ),
    )
    const health = await getAiServiceHealth()
    expect(health.model_loaded).toBe(true)
    expect(health.model_version).toBe('rdd2022-yolov8s-v1')
    expect(health.detail).toBeNull()
  })
})
