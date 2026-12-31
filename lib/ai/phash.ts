import 'server-only'
import sharp from 'sharp'

const HASH_BITS = 64

/**
 * Difference hash (dHash): resize to 9x8 grayscale and record whether each
 * pixel is brighter than its right-hand neighbour. Robust to resizing,
 * recompression and mild crops.
 */
export async function computePerceptualHash(bytes: Uint8Array): Promise<string | null> {
  try {
    const { data } = await sharp(Buffer.from(bytes))
      .rotate()
      .resize(9, 8, { fit: 'fill' })
      .grayscale()
      .raw()
      .toBuffer({ resolveWithObject: true })

    let bits = ''
    for (let row = 0; row < 8; row += 1) {
      for (let col = 0; col < 8; col += 1) {
        const left = data[row * 9 + col]
        const right = data[row * 9 + col + 1]
        bits += left > right ? '1' : '0'
      }
    }

    let hex = ''
    for (let i = 0; i < HASH_BITS; i += 4) {
      hex += parseInt(bits.slice(i, i + 4), 2).toString(16)
    }
    return hex
  } catch (error) {
    console.log('[v0] perceptual hash failed:', error instanceof Error ? error.message : error)
    return null
  }
}

export function hammingDistance(a: string, b: string): number {
  if (a.length !== b.length) return HASH_BITS
  let distance = 0
  for (let i = 0; i < a.length; i += 1) {
    let xor = parseInt(a[i], 16) ^ parseInt(b[i], 16)
    while (xor) {
      distance += xor & 1
      xor >>= 1
    }
  }
  return distance
}

/** Distances at or below this are treated as the same photo (re-encoded / resized). */
export const NEAR_DUPLICATE_DISTANCE = 6
/** Distances at or below this look similar enough to warn a reviewer. */
export const SIMILAR_IMAGE_DISTANCE = 12

export function nearestHash(
  hash: string,
  archive: { hash: string; evidenceId: string | null; reportId: string | null }[],
): { distance: number; evidenceId: string | null; reportId: string | null } | null {
  let best: { distance: number; evidenceId: string | null; reportId: string | null } | null = null
  for (const candidate of archive) {
    const distance = hammingDistance(hash, candidate.hash)
    if (!best || distance < best.distance) {
      best = { distance, evidenceId: candidate.evidenceId, reportId: candidate.reportId }
    }
  }
  return best
}
