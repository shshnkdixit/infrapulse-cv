import { z } from 'zod'
import {
  CATEGORIES,
  EVIDENCE_MIME_TYPES,
  MAX_EVIDENCE_BYTES,
  PRIORITIES,
  SEVERITIES,
  STATUSES,
} from '@/lib/domain'

const uuid = z.string().uuid()

export const emailSchema = z
  .string()
  .trim()
  .min(1, 'Email is required')
  .max(254, 'Email is too long')
  .email('Enter a valid email address')
  .toLowerCase()

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be 72 characters or fewer')
  .refine((value) => /[A-Za-z]/.test(value) && /\d/.test(value), {
    message: 'Password must contain both letters and numbers',
  })

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required').max(200),
})

export const signUpSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Enter your full name')
    .max(80, 'Name is too long'),
  email: emailSchema,
  phone: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number')
    .optional()
    .or(z.literal('')),
  password: passwordSchema,
})

export const profileSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name').max(80),
  phone: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number')
    .optional()
    .or(z.literal('')),
  city: z.string().trim().min(2, 'Enter your city').max(60),
})

export const resetRequestSchema = z.object({ email: emailSchema })

export const reportSchema = z.object({
  category: z.enum(CATEGORIES),
  description: z
    .string()
    .trim()
    .min(10, 'Describe the damage in at least 10 characters')
    .max(2000, 'Description must be 2000 characters or fewer'),
  severity: z.enum(SEVERITIES),
  latitude: z.coerce
    .number()
    .min(-90, 'Latitude is out of range')
    .max(90, 'Latitude is out of range'),
  longitude: z.coerce
    .number()
    .min(-180, 'Longitude is out of range')
    .max(180, 'Longitude is out of range'),
  accuracy: z.coerce.number().min(0).max(100000).optional(),
  address: z.string().trim().max(240).optional().or(z.literal('')),
  landmark: z.string().trim().max(160).optional().or(z.literal('')),
  roadSegmentId: uuid.optional().or(z.literal('')),
  isPublic: z.boolean().default(true),
})

export const statusUpdateSchema = z.object({
  reportId: uuid,
  status: z.enum(STATUSES),
  title: z.string().trim().min(3, 'Add a short headline').max(120),
  note: z.string().trim().max(1000).optional().or(z.literal('')),
  isPublic: z.boolean().default(true),
  rejectionReason: z.string().trim().max(500).optional().or(z.literal('')),
})

export const prioritySchema = z.object({
  reportId: uuid,
  priority: z.enum(PRIORITIES),
})

export const assignmentSchema = z.object({
  reportId: uuid,
  authorityId: uuid,
  departmentId: uuid.optional().or(z.literal('')),
  officerId: uuid.optional().or(z.literal('')),
  contractorId: uuid.optional().or(z.literal('')),
  note: z.string().trim().max(500).optional().or(z.literal('')),
})

export const ownershipSchema = z.object({
  segmentId: uuid,
  authorityId: uuid,
  departmentId: uuid.optional().or(z.literal('')),
  ownershipType: z.enum(['owner', 'maintainer', 'jurisdiction']),
  sourceReference: z.string().trim().max(240).optional().or(z.literal('')),
  notes: z.string().trim().max(500).optional().or(z.literal('')),
})

export const segmentSchema = z.object({
  name: z.string().trim().min(3, 'Enter the road name').max(120),
  roadCode: z.string().trim().max(40).optional().or(z.literal('')),
  zoneId: uuid.optional().or(z.literal('')),
})

export const authoritySchema = z.object({
  name: z.string().trim().min(3, 'Enter the authority name').max(140),
  code: z.string().trim().min(2, 'Enter a short code').max(16).toUpperCase(),
  authorityType: z.enum(['municipal', 'pwd', 'nhai', 'development_authority', 'other']),
  contactEmail: z.string().trim().email('Enter a valid email').optional().or(z.literal('')),
  contactPhone: z.string().trim().max(20).optional().or(z.literal('')),
  website: z.string().trim().url('Enter a valid URL').optional().or(z.literal('')),
  notes: z.string().trim().max(500).optional().or(z.literal('')),
})

export const departmentSchema = z.object({
  authorityId: uuid,
  name: z.string().trim().min(3, 'Enter the department name').max(140),
  code: z.string().trim().max(24).optional().or(z.literal('')),
  description: z.string().trim().max(400).optional().or(z.literal('')),
})

export const officerSchema = z.object({
  authorityId: uuid,
  departmentId: uuid.optional().or(z.literal('')),
  designation: z.string().trim().max(80).optional().or(z.literal('')),
  employeeCode: z.string().trim().max(40).optional().or(z.literal('')),
  phone: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number')
    .optional()
    .or(z.literal('')),
})

export const contractorSchema = z.object({
  authorityId: uuid.optional().or(z.literal('')),
  companyName: z.string().trim().min(2, 'Enter the company name').max(140),
  contactPerson: z.string().trim().max(80).optional().or(z.literal('')),
  phone: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number')
    .optional()
    .or(z.literal('')),
  email: z.string().trim().email('Enter a valid email').optional().or(z.literal('')),
  registrationNo: z.string().trim().max(60).optional().or(z.literal('')),
})

export const roleChangeSchema = z.object({
  userId: uuid,
  role: z.enum(['citizen', 'department_officer', 'contractor', 'admin', 'super_admin']),
})

export const sensorEventSchema = z.object({
  device_id: z.string().trim().min(2).max(80),
  platform: z.enum(['android', 'ios', 'web', 'other']).default('android'),
  event_type: z
    .enum(['impact', 'pothole_candidate', 'vibration', 'speed_bump', 'other'])
    .default('impact'),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  gps_accuracy_m: z.number().min(0).max(100000).optional(),
  speed_kmh: z.number().min(0).max(300).optional(),
  accel_x: z.number().optional(),
  accel_y: z.number().optional(),
  accel_z: z.number().optional(),
  gyro_x: z.number().optional(),
  gyro_y: z.number().optional(),
  gyro_z: z.number().optional(),
  magnitude: z.number().optional(),
  detection_confidence: z.number().min(0).max(1).optional(),
  recorded_at: z.string().datetime().optional(),
})

/* --------------------------------------------------------------- file checks */

export type EvidenceCheck =
  | { ok: true; mime: (typeof EVIDENCE_MIME_TYPES)[number]; ext: string }
  | { ok: false; error: string }

const MIME_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
}

/** Magic-number sniffing so a renamed non-image file cannot slip through. */
function sniffMime(bytes: Uint8Array): string | null {
  const startsWith = (...sig: number[]) => sig.every((b, i) => bytes[i] === b)

  if (startsWith(0xff, 0xd8, 0xff)) return 'image/jpeg'
  if (startsWith(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return 'image/png'
  if (startsWith(0x52, 0x49, 0x46, 0x46) && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) {
    return 'image/webp'
  }
  // ISO-BMFF container: bytes 4..7 == 'ftyp', brand at 8..11
  if (bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) {
    const brand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11])
    if (['heic', 'heix', 'hevc', 'heim', 'heis', 'mif1', 'msf1'].includes(brand)) return 'image/heic'
  }
  return null
}

export async function validateEvidenceFile(file: File): Promise<EvidenceCheck> {
  if (!file || file.size === 0) return { ok: false, error: 'The file is empty.' }
  if (file.size > MAX_EVIDENCE_BYTES) {
    return { ok: false, error: 'Each image must be 10 MB or smaller.' }
  }

  const declared = (file.type || '').toLowerCase()
  if (!(EVIDENCE_MIME_TYPES as readonly string[]).includes(declared)) {
    return { ok: false, error: 'Only JPEG, PNG, WebP or HEIC images are accepted.' }
  }

  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  const sniffed = sniffMime(head)
  if (!sniffed) {
    return { ok: false, error: 'The file content is not a readable image.' }
  }
  if (sniffed !== declared) {
    return { ok: false, error: 'The file content does not match its declared image type.' }
  }

  return { ok: true, mime: sniffed as (typeof EVIDENCE_MIME_TYPES)[number], ext: MIME_EXT[sniffed] }
}

export const TERMINAL_STATUSES = ['resolved', 'rejected', 'duplicate'] as const

export { canReviewerSetStatus } from '@/lib/domain'

/* ----------------------------------------------------- privileged actions */

export const reviewComplaintSchema = z.object({
  reportId: uuid,
  status: z.enum(STATUSES),
  title: z
    .string()
    .trim()
    .min(3, 'Add a short headline')
    .max(120, 'Headline must be 120 characters or fewer'),
  description: z.string().trim().max(1200, 'Details must be 1200 characters or fewer').optional(),
  isPublic: z.boolean().optional(),
})

export const assignComplaintInputSchema = z.object({
  reportId: uuid,
  authorityId: uuid,
  departmentId: uuid.nullable().optional().or(z.literal('')),
  note: z.string().trim().max(500, 'Note must be 500 characters or fewer').optional().or(z.literal('')),
})

export const resolveOwnershipInputSchema = z.object({
  queueId: uuid,
  authorityId: uuid,
  departmentId: uuid.nullable().optional().or(z.literal('')),
  confirmSegmentOwnership: z.boolean().optional(),
  note: z.string().trim().max(500, 'Note must be 500 characters or fewer').optional().or(z.literal('')),
})

export const createContractorInputSchema = z.object({
  companyName: z.string().trim().min(2, 'Enter the contractor company name').max(140),
  contactPerson: z.string().trim().max(80).optional().or(z.literal('')),
  phone: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number')
    .optional()
    .or(z.literal('')),
  email: z.string().trim().email('Enter a valid email').optional().or(z.literal('')),
  authorityId: uuid.nullable().optional().or(z.literal('')),
  registrationNo: z.string().trim().max(60).optional().or(z.literal('')),
})

export const createRepairTaskInputSchema = z.object({
  reportId: uuid,
  contractorId: uuid.nullable().optional().or(z.literal('')),
  title: z.string().trim().min(3, 'Add a short task title').max(160),
  description: z.string().trim().max(1000).optional().or(z.literal('')),
  priority: z.enum(PRIORITIES).optional(),
  dueAt: z.string().datetime({ offset: true }).nullable().optional(),
  costEstimate: z.number().min(0, 'Cost cannot be negative').max(1_000_000_000).nullable().optional(),
})

export const uploadRepairEvidenceSchema = z.object({
  taskId: uuid,
  phase: z.enum(['before', 'progress', 'after']),
  note: z.string().trim().max(500).optional().or(z.literal('')),
})

export const completeRepairTaskSchema = z.object({
  taskId: uuid,
  note: z.string().trim().max(1000).optional().or(z.literal('')),
})

export const comparisonReviewSchema = z.object({
  comparisonId: uuid,
  verdict: z.enum(['verified', 'inconclusive', 'failed']),
  note: z.string().trim().max(500).optional().or(z.literal('')),
})

export const clearSuspicionSchema = z.object({
  reportId: uuid,
  note: z.string().trim().max(500).optional().or(z.literal('')),
})

export const linkContractorSchema = z.object({
  contractorId: uuid,
  userEmail: emailSchema,
})
