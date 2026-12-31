import { describe, expect, it } from 'vitest'
import {
  assignComplaintInputSchema,
  completeRepairTaskSchema,
  createRepairTaskInputSchema,
  linkContractorSchema,
  reportSchema,
  reviewComplaintSchema,
  signUpSchema,
  validateEvidenceFile,
} from '@/lib/validation'

const UUID = '11111111-1111-4111-8111-111111111111'

const validReport = {
  category: 'pothole',
  description: 'A deep pothole across the left lane near the junction.',
  severity: 'high',
  latitude: 26.4499,
  longitude: 80.3319,
}

describe('reportSchema', () => {
  it('accepts a valid complaint', () => {
    expect(reportSchema.safeParse(validReport).success).toBe(true)
  })

  it('coerces coordinates sent as strings from the form', () => {
    const parsed = reportSchema.safeParse({ ...validReport, latitude: '26.45', longitude: '80.33' })
    expect(parsed.success).toBe(true)
    if (parsed.success) expect(parsed.data.latitude).toBe(26.45)
  })

  it('rejects out-of-range coordinates, short descriptions and unknown categories', () => {
    expect(reportSchema.safeParse({ ...validReport, latitude: 200 }).success).toBe(false)
    expect(reportSchema.safeParse({ ...validReport, description: 'too short' }).success).toBe(false)
    expect(reportSchema.safeParse({ ...validReport, category: 'sinkhole' }).success).toBe(false)
  })

  it('rejects a non-uuid road segment id', () => {
    expect(reportSchema.safeParse({ ...validReport, roadSegmentId: 'seg-1' }).success).toBe(false)
    expect(reportSchema.safeParse({ ...validReport, roadSegmentId: UUID }).success).toBe(true)
  })
})

describe('signUpSchema', () => {
  it('validates the mobile number format (optional)', () => {
    const base = { fullName: 'Ananya Verma', email: 'A@Example.com', password: 'abcd1234' }
    expect(signUpSchema.safeParse({ ...base, phone: '' }).success).toBe(true)
    expect(signUpSchema.safeParse({ ...base, phone: '9876543210' }).success).toBe(true)
    expect(signUpSchema.safeParse({ ...base, phone: '12345' }).success).toBe(false)
  })

  it('requires letters and digits in the password', () => {
    expect(
      signUpSchema.safeParse({ fullName: 'Ananya', email: 'a@b.co', password: 'abcdefgh', phone: '' })
        .success,
    ).toBe(false)
    expect(
      signUpSchema.safeParse({ fullName: 'Ananya', email: 'a@b.co', password: 'abcd1234', phone: '' })
        .success,
    ).toBe(true)
  })
})

describe('privileged action schemas', () => {
  it('validates review input', () => {
    expect(reviewComplaintSchema.safeParse({ reportId: UUID, status: 'verified', title: 'Verified' }).success).toBe(true)
    expect(reviewComplaintSchema.safeParse({ reportId: 'nope', status: 'verified', title: 'Verified' }).success).toBe(false)
    expect(reviewComplaintSchema.safeParse({ reportId: UUID, status: 'made_up', title: 'Verified' }).success).toBe(false)
    expect(reviewComplaintSchema.safeParse({ reportId: UUID, status: 'verified', title: 'x' }).success).toBe(false)
  })

  it('accepts an empty department when assigning', () => {
    const parsed = assignComplaintInputSchema.safeParse({
      reportId: UUID,
      authorityId: UUID,
      departmentId: '',
      note: '',
    })
    expect(parsed.success).toBe(true)
  })

  it('rejects negative or non-numeric repair costs', () => {
    const base = { reportId: UUID, title: 'Patch the pothole' }
    expect(createRepairTaskInputSchema.safeParse({ ...base, costEstimate: -5 }).success).toBe(false)
    expect(createRepairTaskInputSchema.safeParse({ ...base, costEstimate: Number.NaN }).success).toBe(false)
    expect(createRepairTaskInputSchema.safeParse({ ...base, costEstimate: 2500 }).success).toBe(true)
  })

  it('validates completion and contractor linking input', () => {
    expect(completeRepairTaskSchema.safeParse({ taskId: UUID, note: 'Fixed' }).success).toBe(true)
    expect(completeRepairTaskSchema.safeParse({ taskId: 'task-1' }).success).toBe(false)
    const link = linkContractorSchema.safeParse({ contractorId: UUID, userEmail: 'Site@Example.com' })
    expect(link.success).toBe(true)
    if (link.success) expect(link.data.userEmail).toBe('site@example.com')
  })
})

describe('validateEvidenceFile', () => {
  const jpegBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01])
  const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d])

  it('accepts a real JPEG whose type matches its magic bytes', async () => {
    const file = new File([jpegBytes], 'road.jpg', { type: 'image/jpeg' })
    const result = await validateEvidenceFile(file)
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.ext).toBe('jpg')
  })

  it('rejects a renamed PNG disguised as a JPEG', async () => {
    const file = new File([pngBytes], 'road.jpg', { type: 'image/jpeg' })
    const result = await validateEvidenceFile(file)
    expect(result.ok).toBe(false)
  })

  it('rejects unsupported types, text files and empty files', async () => {
    const text = new File(['hello world, not an image'], 'notes.txt', { type: 'text/plain' })
    expect((await validateEvidenceFile(text)).ok).toBe(false)

    const fake = new File(['hello world, not an image'], 'notes.jpg', { type: 'image/jpeg' })
    expect((await validateEvidenceFile(fake)).ok).toBe(false)

    const empty = new File([], 'empty.jpg', { type: 'image/jpeg' })
    expect((await validateEvidenceFile(empty)).ok).toBe(false)
  })
})
