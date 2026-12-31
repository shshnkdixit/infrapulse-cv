/**
 * Small in-process sliding-window rate limiter for API routes.
 * Per server instance only — good enough to blunt accidental loops and
 * scripted bursts; pair with provider-side limits for hard guarantees.
 */
type Bucket = { hits: number[] }

const buckets = new Map<string, Bucket>()

export function rateLimit(key: string, limit: number, windowMs: number): { ok: boolean; retryAfterSeconds: number } {
  const now = Date.now()
  const bucket = buckets.get(key) ?? { hits: [] }
  bucket.hits = bucket.hits.filter((timestamp) => now - timestamp < windowMs)

  if (bucket.hits.length >= limit) {
    buckets.set(key, bucket)
    const oldest = bucket.hits[0] ?? now
    return { ok: false, retryAfterSeconds: Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000)) }
  }

  bucket.hits.push(now)
  buckets.set(key, bucket)

  if (buckets.size > 5000) {
    for (const [bucketKey, value] of buckets) {
      if (value.hits.length === 0 || now - value.hits[value.hits.length - 1] > windowMs) {
        buckets.delete(bucketKey)
      }
    }
  }

  return { ok: true, retryAfterSeconds: 0 }
}
