import 'server-only'
import { generateText, gateway, Output } from 'ai'
import { z } from 'zod'
import { CATEGORIES, CATEGORY_LABELS, SEVERITIES, SEVERITY_LABELS } from '@/lib/domain'

const VISION_MODEL = 'google/gemini-3.5-flash-lite'

/**
 * True when the AI Gateway has something to authenticate with in this runtime.
 * Vercel deployments and v0 previews inject VERCEL_OIDC_TOKEN automatically.
 */
export function isGatewayConfigured() {
  return Boolean(process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN)
}

export const damageAnalysisSchema = z.object({
  road_scene: z.boolean().describe('True when the photo shows a road, street or footpath surface.'),
  damage_visible: z.boolean().describe('True when road damage is clearly visible in the photo.'),
  category: z
    .enum(CATEGORIES)
    .describe('The damage category that best matches the photo. Use other_hazard if unsure.'),
  severity: z.enum(SEVERITIES).describe('Estimated severity of the visible damage.'),
  confidence: z.number().min(0).max(1).describe('Confidence in the category classification, 0 to 1.'),
  reasoning: z.string().max(400).describe('One or two sentences explaining what is visible.'),
  safety_risk: z
    .string()
    .max(200)
    .nullable()
    .describe('Short note on who is at risk, or null when there is no notable risk.'),
})

export type DamageAnalysis = z.infer<typeof damageAnalysisSchema>

const INSTRUCTIONS = `You are the image verification step of a municipal road-damage complaint system in Kanpur, India.
Inspect the attached citizen photo and judge objectively:
- whether it actually shows a road, street or footpath surface,
- whether road damage is visible (crumbling surface, pothole, cracks, waterlogging, damaged manhole, caved-in road),
- which category and severity fit best,
- and how confident you are.

Be strict about authenticity signals: screenshots, stock images, indoor scenes, unrelated photos or heavily edited images are not valid road evidence. When the photo does not show a road surface, set road_scene to false and damage_visible to false.

Category options:
${CATEGORIES.map((value) => `- ${value}: ${CATEGORY_LABELS[value]}`).join('\n')}

Severity options:
${SEVERITIES.map((value) => `- ${value}: ${SEVERITY_LABELS[value]}`).join('\n')}`

/**
 * Runs vision analysis on a single evidence photo through the AI Gateway.
 * Returns null when the model is unavailable or the call fails, so the
 * complaint can still be created and reviewed manually.
 */
export async function analyzeDamagePhoto(photo: {
  bytes: Uint8Array
  mediaType: string
}): Promise<DamageAnalysis | null> {
  try {
    const { output } = await generateText({
      model: gateway(VISION_MODEL),
      output: Output.object({ schema: damageAnalysisSchema }),
      temperature: 0,
      abortSignal: AbortSignal.timeout(30_000),
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: INSTRUCTIONS },
            { type: 'image', image: photo.bytes, mediaType: photo.mediaType },
          ],
        },
      ],
    })

    return output ?? null
  } catch (error) {
    console.log('[v0] damage analysis failed:', error instanceof Error ? error.message : error)
    return null
  }
}
