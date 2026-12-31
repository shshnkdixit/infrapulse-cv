'use server'

import { createHash, randomUUID } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { getSession, requireUser } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { reportSchema, validateEvidenceFile } from '@/lib/validation'
import { analyzeDamagePhoto, type DamageAnalysis } from '@/lib/ai/detect'
import { assessEvidence } from '@/lib/ai/verify'
import { fail, firstError, type FormState } from '@/lib/forms'
import { bboxDelta, haversineMeters } from '@/lib/geo'
import { CATEGORY_LABELS, CITY, SEVERITY_LABELS } from '@/lib/domain'

const MAX_PHOTOS = 3
const DUPLICATE_REPORT_RADIUS_M = 75
const BUCKET = 'report-evidence'

type EvidenceMeta = {
  capturedAt?: string | null
  source?: 'camera' | 'gallery'
  gpsLat?: number | null
  gpsLng?: number | null
}

function parseMeta(raw: FormDataEntryValue | null): EvidenceMeta[] {
  if (typeof raw !== 'string') return []
  try {
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.slice(0, MAX_PHOTOS) : []
  } catch {
    return []
  }
}

function isIsoDate(value: unknown): value is string {
  return typeof value === 'string' && !Number.isNaN(new Date(value).getTime())
}

export async function createReportAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const session = await getSession()
  if (!session) return fail('Your session expired. Sign in again to submit a complaint.')
  if (!session.profile.is_active) return fail('This account is disabled and cannot submit complaints.')

  const parsed = reportSchema.safeParse({
    category: formData.get('category'),
    description: formData.get('description'),
    severity: formData.get('severity'),
    latitude: formData.get('latitude'),
    longitude: formData.get('longitude'),
    accuracy: formData.get('accuracy') || undefined,
    address: formData.get('address') ?? '',
    landmark: formData.get('landmark') ?? '',
    roadSegmentId: formData.get('roadSegmentId') ?? '',
    isPublic: formData.get('isPublic') === 'on',
  })

  if (!parsed.success) {
    return fail('Some details need attention.', firstError(parsed.error.issues))
  }

  const files = formData
    .getAll('photos')
    .filter((entry): entry is File => entry instanceof File && entry.size > 0)

  if (files.length === 0) {
    return fail('Add at least one photo of the damage.', {
      photos: 'Add at least one photo of the damage.',
    })
  }
  if (files.length > MAX_PHOTOS) {
    return fail(`Attach up to ${MAX_PHOTOS} photos.`, { photos: `Attach up to ${MAX_PHOTOS} photos.` })
  }

  const meta = parseMeta(formData.get('evidenceMeta'))

  type PreparedFile = {
    file: File
    buffer: Buffer
    mime: string
    ext: string
    sha256: string
    meta: EvidenceMeta
  }

  const prepared: PreparedFile[] = []
  for (let index = 0; index < files.length; index += 1) {
    const file = files[index]
    const check = await validateEvidenceFile(file)
    if (!check.ok) {
      return fail(check.error, { photos: check.error })
    }
    const buffer = Buffer.from(await file.arrayBuffer())
    prepared.push({
      file,
      buffer,
      mime: check.mime,
      ext: check.ext,
      sha256: createHash('sha256').update(buffer).digest('hex'),
      meta: meta[index] ?? {},
    })
  }

  const admin = createAdminClient()
  const { latitude, longitude } = parsed.data
  const reportedAtIso = new Date().toISOString()

  // Resolve road ownership from the road segment the citizen picked.
  let authorityId: string | null = null
  let departmentId: string | null = null
  let zoneId: string | null = null
  let ownershipStatus: 'unverified' | 'verified' | 'ambiguous' = 'unverified'
  let roadSegmentId: string | null = parsed.data.roadSegmentId || null

  if (roadSegmentId) {
    const { data: segment } = await admin
      .from('road_segments')
      .select('id, authority_id, department_id, maintenance_zone_id, ownership_verified')
      .eq('id', roadSegmentId)
      .maybeSingle()

    if (!segment) {
      roadSegmentId = null
    } else {
      authorityId = segment.authority_id ?? null
      departmentId = (segment as { department_id: string | null }).department_id ?? null
      zoneId = (segment as { maintenance_zone_id: string | null }).maintenance_zone_id ?? null
      ownershipStatus = (segment as { ownership_verified: boolean }).ownership_verified
        ? 'verified'
        : 'unverified'
    }
  }

  // Exact-duplicate photo detection across the whole evidence archive.
  const hashes = prepared.map((item) => item.sha256)
  const { data: duplicatePhotos } = await admin
    .from('damage_evidence')
    .select('id, report_id, sha256')
    .in('sha256', hashes)

  const duplicateByHash = new Map<string, { evidenceId: string; reportId: string }>()
  for (const row of (duplicatePhotos ?? []) as { id: string; report_id: string; sha256: string }[]) {
    if (!duplicateByHash.has(row.sha256)) {
      duplicateByHash.set(row.sha256, { evidenceId: row.id, reportId: row.report_id })
    }
  }

  // Nearby open complaint with the same category = likely duplicate complaint.
  const { latDelta, lngDelta } = bboxDelta(DUPLICATE_REPORT_RADIUS_M)
  const { data: nearby } = await admin
    .from('road_reports')
    .select('id, complaint_id, latitude, longitude, status, category')
    .eq('category', parsed.data.category)
    .not('status', 'in', '("resolved","rejected","duplicate")')
    .gte('latitude', latitude - latDelta)
    .lte('latitude', latitude + latDelta)
    .gte('longitude', longitude - lngDelta)
    .lte('longitude', longitude + lngDelta)
    .limit(20)

  const nearbyDuplicate = ((nearby ?? []) as {
    id: string
    complaint_id: string
    latitude: number
    longitude: number
  }[]).find(
    (row) => haversineMeters(latitude, longitude, row.latitude, row.longitude) <= DUPLICATE_REPORT_RADIUS_M,
  )

  const { data: report, error: insertError } = await admin
    .from('road_reports')
    .insert({
      reporter_id: session.id,
      category: parsed.data.category,
      description: parsed.data.description,
      severity: parsed.data.severity,
      status: 'ai_verification',
      priority: parsed.data.severity === 'critical' ? 'urgent' : parsed.data.severity === 'high' ? 'high' : 'normal',
      latitude,
      longitude,
      location_accuracy_m: parsed.data.accuracy ?? null,
      address: parsed.data.address || null,
      landmark: parsed.data.landmark || null,
      city: CITY,
      maintenance_zone_id: zoneId,
      road_segment_id: roadSegmentId,
      authority_id: authorityId,
      department_id: departmentId,
      ownership_status: ownershipStatus,
      is_public: parsed.data.isPublic,
      ai_status: 'pending',
      reported_at: reportedAtIso,
    })
    .select('id, complaint_id, reported_at')
    .single()

  if (insertError || !report) {
    console.log('[v0] report insert failed:', insertError?.message)
    return fail('Could not save the complaint. Please try again.')
  }

  const reportId = report.id as string
  const complaintId = report.complaint_id as string

  // Upload evidence, then analyse each photo.
  const evidenceRows: { id: string; file: PreparedFile }[] = []

  for (const item of prepared) {
    const storagePath = `reports/${reportId}/${randomUUID()}.${item.ext}`
    const { error: uploadError } = await admin.storage
      .from(BUCKET)
      .upload(storagePath, item.buffer, { contentType: item.mime, upsert: false })

    if (uploadError) {
      console.log('[v0] evidence upload failed:', uploadError.message)
      continue
    }

    const capturedAt = isIsoDate(item.meta.capturedAt) ? item.meta.capturedAt : null
    const { data: evidence, error: evidenceError } = await admin
      .from('damage_evidence')
      .insert({
        report_id: reportId,
        uploaded_by: session.id,
        storage_path: storagePath,
        file_name: item.file.name.slice(0, 200),
        mime_type: item.mime,
        file_size_bytes: item.buffer.byteLength,
        sha256: item.sha256,
        captured_at: capturedAt,
        source: item.meta.source === 'gallery' ? 'gallery' : 'camera',
      })
      .select('id')
      .single()

    if (evidenceError || !evidence) {
      console.log('[v0] evidence row insert failed:', evidenceError?.message)
      await admin.storage.from(BUCKET).remove([storagePath])
      continue
    }

    evidenceRows.push({ id: evidence.id as string, file: item })
  }

  const analyses = await Promise.all(
    evidenceRows.map(({ file }) =>
      analyzeDamagePhoto({ bytes: new Uint8Array(file.buffer), mediaType: file.mime }),
    ),
  )

  let aiConfigured = false
  let primaryAnalysis: DamageAnalysis | null = null
  let primaryRowIndex = 0

  analyses.forEach((analysis, index) => {
    if (!analysis) return
    aiConfigured = true
    if (
      !primaryAnalysis ||
      (!primaryAnalysis.damage_visible && analysis.damage_visible) ||
      (primaryAnalysis.damage_visible === analysis.damage_visible &&
        analysis.confidence > primaryAnalysis.confidence)
    ) {
      primaryAnalysis = analysis
      primaryRowIndex = index
    }
  })

  // Assigned inside forEach above, which TS cannot track for narrowing.
  const winningAnalysis = primaryAnalysis as DamageAnalysis | null

  let detectedSeverity: 'low' | 'medium' | 'high' | 'critical' | null = null
  let anySuspicious = false
  const suspicionNotes: string[] = []

  for (let index = 0; index < evidenceRows.length; index += 1) {
    const { id: evidenceId, file } = evidenceRows[index]
    const analysis = analyses[index]
    const duplicate = duplicateByHash.get(file.sha256) ?? null
    const gpsProvided = typeof file.meta.gpsLat === 'number' && typeof file.meta.gpsLng === 'number'
    const gpsDistance = gpsProvided
      ? haversineMeters(latitude, longitude, file.meta.gpsLat as number, file.meta.gpsLng as number)
      : null

    const assessment = assessEvidence({
      analysis,
      claimedCategory: parsed.data.category,
      claimedSeverity: parsed.data.severity,
      exactDuplicate: Boolean(duplicate),
      capturedAt: isIsoDate(file.meta.capturedAt) ? file.meta.capturedAt : null,
      reportedAt: reportedAtIso,
      hasCoordinates: gpsProvided,
      gpsDistanceMeters: gpsDistance,
    })

    if (assessment.isSuspicious) {
      anySuspicious = true
      if (assessment.suspiciousReason) suspicionNotes.push(assessment.suspiciousReason)
    }

    if (index === primaryRowIndex && analysis) {
      detectedSeverity = analysis.severity
    }

    await admin.from('image_verification_results').insert({
      evidence_id: evidenceId,
      report_id: reportId,
      status: analysis ? 'completed' : 'not_configured',
      provider: analysis ? 'vercel-ai-gateway' : null,
      model_version: analysis ? 'google/gemini-3.5-flash-lite' : null,
      duplicate_detected: assessment.duplicateDetected,
      duplicate_of_evidence_id: duplicate?.evidenceId ?? null,
      exact_duplicate: Boolean(duplicate),
      metadata_consistent: assessment.suspicionScore < 45,
      road_scene_detected: analysis ? analysis.road_scene : null,
      suspicion_score: assessment.suspicionScore,
      suspicion_reasons: assessment.checks
        .filter((check) => check.status === 'fail' || check.status === 'warn')
        .map((check) => check.detail),
      processed_at: new Date().toISOString(),
    })
  }

  if (nearbyDuplicate) {
    anySuspicious = true
    suspicionNotes.push(
      `A complaint with the same category is already open within ${DUPLICATE_REPORT_RADIUS_M} m (${nearbyDuplicate.complaint_id}).`,
    )
    await admin.from('duplicate_report_groups').insert({
      canonical_report_id: nearbyDuplicate.id,
      report_id: reportId,
      reason: `Same category within ${DUPLICATE_REPORT_RADIUS_M} m of ${nearbyDuplicate.complaint_id}`,
    })
  }

  const aiStatus: 'completed' | 'failed' | 'not_configured' = aiConfigured
    ? 'completed'
    : evidenceRows.length > 0
      ? 'failed'
      : 'not_configured'

  const finalSeverity = detectedSeverity ?? parsed.data.severity
  const priority =
    finalSeverity === 'critical' ? 'urgent' : finalSeverity === 'high' ? 'high' : parsed.data.severity === 'low' ? 'low' : 'normal'

  const { error: updateError } = await admin
    .from('road_reports')
    .update({
      status: 'pending_review',
      priority,
      ai_status: aiStatus,
      ai_detected_category: winningAnalysis?.category ?? null,
      ai_confidence: winningAnalysis?.confidence ?? null,
      ai_severity: winningAnalysis?.severity ?? null,
      ai_model_version: winningAnalysis ? 'google/gemini-3.5-flash-lite' : null,
      ai_processed_at: winningAnalysis ? new Date().toISOString() : null,
      is_suspicious: anySuspicious,
      suspicious_reason: anySuspicious ? suspicionNotes.join(' ').slice(0, 900) : null,
    })
    .eq('id', reportId)

  if (updateError) console.log('[v0] report screening update failed:', updateError.message)

  const screeningSummary = winningAnalysis
    ? `Automated screening detected ${CATEGORY_LABELS[winningAnalysis.category]} at ${SEVERITY_LABELS[winningAnalysis.severity]} severity (${Math.round(winningAnalysis.confidence * 100)}% confidence). ${winningAnalysis.reasoning}`
    : 'Automated screening could not run on the photos, so a reviewer will inspect them manually.'

  await admin.from('complaint_updates').insert([
    {
      report_id: reportId,
      status: 'submitted',
      title: 'Complaint received',
      description: `Complaint ${complaintId} was logged for ${parsed.data.address || 'the reported location'} and queued for screening.`,
      is_public: true,
      created_by: session.id,
    },
    {
      report_id: reportId,
      status: 'pending_review',
      title: 'Automated screening complete',
      description: anySuspicious
        ? `${screeningSummary} Authenticity checks raised a flag: ${suspicionNotes.join(' ')}`
        : screeningSummary,
      is_public: true,
      created_by: null,
    },
  ])

  await admin.from('notifications').insert({
    user_id: session.id,
    report_id: reportId,
    title: `Complaint ${complaintId} received`,
    body: 'We are screening your photos and will route the complaint to the road-owning authority shortly.',
  })

  const supabase = await createClient()
  await supabase.rpc('log_audit_event', {
    p_action: 'report.create',
    p_entity_type: 'road_report',
    p_entity_id: reportId,
    p_report_id: reportId,
    p_metadata: {
      complaint_id: complaintId,
      category: parsed.data.category,
      severity: parsed.data.severity,
      ai_status: aiStatus,
      suspicious: anySuspicious,
    },
  })

  await admin.rpc('refresh_public_analytics', { p_city: CITY })

  revalidatePath('/')
  revalidatePath('/dashboard')
  revalidatePath('/complaints')
  revalidatePath('/admin')

  return {
    status: 'success',
    redirectTo: `/complaints/${reportId}?new=1`,
  }
}

export async function confirmResolutionAction(reportId: string, confirmed: boolean): Promise<FormState> {
  const session = await requireUser()
  const admin = createAdminClient()

  const { data: report } = await admin
    .from('road_reports')
    .select('id, complaint_id, reporter_id, status')
    .eq('id', reportId)
    .maybeSingle()

  if (!report) return fail('Complaint not found.')
  if (report.reporter_id !== session.id) return fail('Only the reporter can confirm this repair.')
  if (report.status !== 'awaiting_confirmation' && report.status !== 'repair_completed') {
    return fail('This complaint is not waiting for a confirmation.')
  }

  const now = new Date().toISOString()

  if (confirmed) {
    const { error } = await admin
      .from('road_reports')
      .update({ status: 'resolved', resolved_at: now })
      .eq('id', reportId)
    if (error) return fail('Could not confirm the repair. Try again.')
  } else {
    const { error } = await admin.from('road_reports').update({ status: 'reopened' }).eq('id', reportId)
    if (error) return fail('Could not reopen the complaint. Try again.')
  }

  await admin.from('complaint_updates').insert({
    report_id: reportId,
    status: confirmed ? 'resolved' : 'reopened',
    title: confirmed ? 'Repair confirmed by the reporter' : 'Repair disputed by the reporter',
    description: confirmed
      ? 'The reporter confirmed that the repair is complete and the complaint is now closed.'
      : 'The reporter reported that the repair is incomplete. The complaint is reopened for the authority.',
    is_public: true,
    created_by: session.id,
  })

  const supabase = await createClient()
  await supabase.rpc('log_audit_event', {
    p_action: confirmed ? 'report.confirm_resolution' : 'report.dispute_resolution',
    p_entity_type: 'road_report',
    p_entity_id: reportId,
    p_report_id: reportId,
    p_metadata: { complaint_id: report.complaint_id },
  })

  if (confirmed) {
    await admin.rpc('refresh_public_analytics', { p_city: CITY })
  }

  revalidatePath(`/complaints/${reportId}`)
  revalidatePath('/complaints')
  revalidatePath('/dashboard')
  revalidatePath('/admin')

  return { status: 'success', message: confirmed ? 'Repair confirmed. Complaint closed.' : 'Complaint reopened.' }
}
