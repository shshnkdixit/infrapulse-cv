'use server'

import { createHash, randomUUID } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { getContractorProfile, requireAdmin, requireContractor, requireStaff, requireUser } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { CITY } from '@/lib/domain'
import { fail, type FormState } from '@/lib/forms'
import { validateEvidenceFile } from '@/lib/validation'
import { promoteCorroboratedSensorEvents } from '@/lib/sensor/pipeline'

const BUCKET = 'report-evidence'
const OPEN_FOR_ROUTING = ['submitted', 'ai_verification', 'pending_review', 'on_hold', 'reopened', 'escalated']

async function logAudit(
  action: string,
  entityType: string,
  entityId: string | null,
  reportId: string | null,
  metadata: Record<string, unknown>,
) {
  try {
    const supabase = await createClient()
    const { error } = await supabase.rpc('log_audit_event', {
      p_action: action,
      p_entity_type: entityType,
      p_entity_id: entityId,
      p_report_id: reportId,
      p_metadata: metadata,
    })
    if (error) console.log('[v0] audit log failed:', error.message)
  } catch (error) {
    console.log('[v0] audit log exception:', error instanceof Error ? error.message : error)
  }
}

function revalidateAll(reportId?: string) {
  revalidatePath('/admin')
  revalidatePath('/admin/ownership')
  revalidatePath('/admin/repairs')
  revalidatePath('/admin/sensors')
  revalidatePath('/admin/analytics')
  revalidatePath('/contractor')
  if (reportId) {
    revalidatePath(`/admin/complaints/${reportId}`)
    revalidatePath(`/complaints/${reportId}`)
  }
  revalidatePath('/complaints')
  revalidatePath('/transparency')
  revalidatePath('/map')
}

/* ------------------------------------------------------- ownership routing */

export async function resolveOwnershipAction(input: {
  queueId: string
  authorityId: string
  departmentId?: string | null
  confirmSegmentOwnership?: boolean
  note?: string
}): Promise<FormState> {
  const session = await requireStaff()
  if (!input.authorityId) return fail('Choose the authority that owns the road.')

  const admin = createAdminClient()
  const { data: queueRow } = await admin
    .from('ownership_verification_queue')
    .select('id, report_id, status, candidate_segment_id, reason')
    .eq('id', input.queueId)
    .maybeSingle()

  if (!queueRow) return fail('Queue item not found.')
  if (queueRow.status !== 'open') return fail('This queue item was already resolved.')

  const [{ data: report }, { data: authority }] = await Promise.all([
    admin.from('road_reports').select('id, complaint_id, reporter_id, status, department_id').eq('id', queueRow.report_id).maybeSingle(),
    admin.from('authorities').select('id, name, code, is_active').eq('id', input.authorityId).maybeSingle(),
  ])
  if (!report) return fail('Complaint not found.')
  if (!authority || !authority.is_active) return fail('That authority is not available.')

  const departmentId = input.departmentId || null
  if (departmentId) {
    const { data: dept } = await admin
      .from('departments')
      .select('id, authority_id')
      .eq('id', departmentId)
      .maybeSingle()
    if (!dept || dept.authority_id !== authority.id) {
      return fail('The chosen department does not belong to that authority.')
    }
  }

  if (input.confirmSegmentOwnership && queueRow.candidate_segment_id) {
    const { error: segError } = await admin
      .from('road_segments')
      .update({
        authority_id: authority.id,
        department_id: departmentId,
        ownership_verified: true,
        ownership_source: `Verified by ${session.email ?? 'staff'} on ${new Date().toISOString().slice(0, 10)}`,
      })
      .eq('id', queueRow.candidate_segment_id)
    if (segError) return fail('Could not update the road segment ownership record.')
  }

  const nextStatus = OPEN_FOR_ROUTING.includes(report.status) ? 'authority_assigned' : report.status

  const { error: reportError } = await admin
    .from('road_reports')
    .update({
      authority_id: authority.id,
      department_id: departmentId,
      ownership_status: 'verified',
      status: nextStatus,
    })
    .eq('id', report.id)
  if (reportError) return fail('Could not update the complaint.')

  await admin
    .from('complaint_assignments')
    .update({ status: 'reassigned', completed_at: new Date().toISOString() })
    .eq('report_id', report.id)
    .eq('status', 'active')

  await admin.from('complaint_assignments').insert({
    report_id: report.id,
    authority_id: authority.id,
    department_id: departmentId,
    assigned_by: session.id,
    note: input.note?.trim() || `Ownership verified: ${queueRow.reason}`,
    status: 'active',
  })

  const { error: queueError } = await admin
    .from('ownership_verification_queue')
    .update({
      status: 'resolved',
      resolved_by: session.id,
      resolved_at: new Date().toISOString(),
      resolution_note: input.note?.trim() || `Assigned to ${authority.name}`,
    })
    .eq('id', queueRow.id)
  if (queueError) return fail('Could not close the queue item.')

  await admin.from('complaint_updates').insert({
    report_id: report.id,
    status: 'authority_assigned',
    title: `Ownership verified: ${authority.name}`,
    description: input.note?.trim() || `${authority.name} (${authority.code}) confirmed as the road owner for this complaint.`,
    is_public: true,
    created_by: session.id,
  })

  if (report.reporter_id) {
    await admin.from('notifications').insert({
      user_id: report.reporter_id,
      report_id: report.id,
      kind: 'authority_assigned',
      title: `Complaint ${report.complaint_id} routed to ${authority.name}`,
      body: 'Road ownership was verified and the complaint is now with the responsible authority.',
    })
  }

  await logAudit('ownership.resolve', 'road_report', report.id, report.id, {
    queue_id: queueRow.id,
    authority_code: authority.code,
    segment_ownership_confirmed: Boolean(input.confirmSegmentOwnership),
  })

  revalidateAll(report.id)
  return { status: 'success', message: `Ownership verified and routed to ${authority.name}.` }
}

/* ------------------------------------------------------- contractor records */

export async function createContractorAction(input: {
  companyName: string
  contactPerson?: string
  phone?: string
  email?: string
  authorityId?: string | null
  registrationNo?: string
}): Promise<FormState> {
  await requireAdmin()
  const name = input.companyName?.trim()
  if (!name || name.length < 2) return fail('Enter the contractor company name.')

  const admin = createAdminClient()
  const { data, error } = await admin
    .from('contractors')
    .insert({
      company_name: name.slice(0, 140),
      contact_person: input.contactPerson?.trim() || null,
      phone: input.phone?.trim() || null,
      email: input.email?.trim().toLowerCase() || null,
      registration_no: input.registrationNo?.trim() || null,
      authority_id: input.authorityId || null,
    })
    .select('id')
    .single()

  if (error || !data) {
    console.log('[v0] contractor create failed:', error?.message)
    return fail('Could not save the contractor.')
  }
  await logAudit('contractor.create', 'contractor', data.id, null, { company_name: name })
  revalidatePath('/admin/repairs')
  return { status: 'success', message: 'Contractor added.' }
}

/* --------------------------------------------------------- repair workflow */

export async function createRepairTaskAction(input: {
  reportId: string
  contractorId?: string | null
  title: string
  description?: string
  priority?: 'low' | 'normal' | 'high' | 'urgent'
  dueAt?: string | null
  costEstimate?: number | null
}): Promise<FormState> {
  const session = await requireStaff()
  const title = input.title?.trim()
  if (!title || title.length < 3) return fail('Add a short task title.')

  const admin = createAdminClient()
  const { data: report } = await admin
    .from('road_reports')
    .select('id, complaint_id, reporter_id, status, authority_id, department_id')
    .eq('id', input.reportId)
    .maybeSingle()
  if (!report) return fail('Complaint not found.')
  if (['resolved', 'rejected', 'duplicate'].includes(report.status)) {
    return fail('Closed complaints cannot get a new repair task.')
  }

  const { data: activeAssignment } = await admin
    .from('complaint_assignments')
    .select('id, contractor_id')
    .eq('report_id', report.id)
    .eq('status', 'active')
    .order('assigned_at', { ascending: false })
    .maybeSingle()

  const { data: task, error } = await admin
    .from('repair_tasks')
    .insert({
      report_id: report.id,
      assignment_id: activeAssignment?.id ?? null,
      contractor_id: input.contractorId || activeAssignment?.contractor_id || null,
      authority_id: report.authority_id,
      title: title.slice(0, 160),
      description: input.description?.trim() || null,
      priority: input.priority ?? 'normal',
      due_at: input.dueAt || null,
      cost_estimate: input.costEstimate ?? null,
      created_by: session.id,
    })
    .select('id')
    .single()

  if (error || !task) {
    console.log('[v0] repair task insert failed:', error?.message)
    return fail('Could not create the repair task.')
  }

  if (['submitted', 'ai_verification', 'pending_review', 'verified', 'on_hold', 'reopened', 'escalated'].includes(report.status)) {
    await admin.from('road_reports').update({ status: 'authority_assigned' }).eq('id', report.id)
  }

  await admin.from('complaint_updates').insert({
    report_id: report.id,
    status: 'authority_assigned',
    title: 'Repair task created',
    description: title.slice(0, 500),
    is_public: true,
    created_by: session.id,
  })

  if (report.reporter_id) {
    await admin.from('notifications').insert({
      user_id: report.reporter_id,
      report_id: report.id,
      kind: 'repair_scheduled',
      title: `Repair task opened for ${report.complaint_id}`,
      body: title.slice(0, 200),
    })
  }

  await logAudit('repair.create', 'repair_task', task.id, report.id, { contractor_id: input.contractorId ?? null })
  revalidateAll(report.id)
  return { status: 'success', message: 'Repair task created.' }
}

async function loadContractorTask(taskId: string) {
  const session = await requireContractor('/contractor')
  const admin = createAdminClient()
  const profile = await getContractorProfile(session)
  if (!profile) return { error: 'Your account is not linked to a contractor record yet. Ask an admin to add you.' as string }

  const { data: task } = await admin
    .from('repair_tasks')
    .select('id, report_id, contractor_id, status, title')
    .eq('id', taskId)
    .maybeSingle()
  if (!task) return { error: 'Repair task not found.' }
  if (task.contractor_id !== profile.id) return { error: 'This task is assigned to another contractor.' }
  return { session, admin, task, profile }
}

export async function acceptRepairTaskAction(taskId: string): Promise<FormState> {
  const loaded = await loadContractorTask(taskId)
  if ('error' in loaded) return fail(loaded.error ?? 'Not allowed.')
  const { admin, task, session } = loaded
  if (task.status !== 'planned') return fail('Only planned tasks can be accepted.')

  const { error } = await admin
    .from('repair_tasks')
    .update({ status: 'accepted', scheduled_for: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq('id', task.id)
  if (error) return fail('Could not accept the task.')

  await admin.from('complaint_updates').insert({
    report_id: task.report_id,
    status: 'authority_assigned',
    title: 'Contractor accepted the repair task',
    description: `${task.title} was accepted and is being scheduled.`,
    is_public: true,
    created_by: session.id,
  })
  await logAudit('repair.accept', 'repair_task', task.id, task.report_id, {})
  revalidateAll(task.report_id)
  return { status: 'success', message: 'Task accepted.' }
}

export async function startRepairTaskAction(taskId: string): Promise<FormState> {
  const loaded = await loadContractorTask(taskId)
  if ('error' in loaded) return fail(loaded.error ?? 'Not allowed.')
  const { admin, task, session } = loaded
  if (!['accepted', 'planned'].includes(task.status)) return fail('Only accepted tasks can be started.')

  const now = new Date().toISOString()
  const { error } = await admin.from('repair_tasks').update({ status: 'in_progress', started_at: now }).eq('id', task.id)
  if (error) return fail('Could not start the task.')

  await admin.from('road_reports').update({ status: 'in_progress' }).eq('id', task.report_id)
  await admin.from('complaint_updates').insert({
    report_id: task.report_id,
    status: 'in_progress',
    title: 'Repair work started',
    description: `${task.title} is now in progress on site.`,
    is_public: true,
    created_by: session.id,
  })

  const { data: report } = await admin.from('road_reports').select('reporter_id, complaint_id').eq('id', task.report_id).maybeSingle()
  if (report?.reporter_id) {
    await admin.from('notifications').insert({
      user_id: report.reporter_id,
      report_id: task.report_id,
      kind: 'repair_started',
      title: `Repair work started on ${report.complaint_id}`,
      body: 'The contractor has begun the repair on site.',
    })
  }

  await logAudit('repair.start', 'repair_task', task.id, task.report_id, {})
  revalidateAll(task.report_id)
  return { status: 'success', message: 'Task started.' }
}

export async function uploadRepairEvidenceAction(formData: FormData): Promise<FormState> {
  const session = await requireUser()
  const taskId = String(formData.get('taskId') ?? '')
  const phase = String(formData.get('phase') ?? 'progress')
  const note = String(formData.get('note') ?? '').trim() || null
  const file = formData.get('photo')

  if (!['before', 'progress', 'after'].includes(phase)) return fail('Unknown evidence phase.')
  if (!(file instanceof File) || file.size === 0) return fail('Choose a photo to upload.')

  const admin = createAdminClient()
  const { data: task } = await admin
    .from('repair_tasks')
    .select('id, report_id, contractor_id, status')
    .eq('id', taskId)
    .maybeSingle()
  if (!task) return fail('Repair task not found.')

  const staff = ['admin', 'super_admin', 'department_officer'].includes(session.profile.role)
  if (!staff) {
    const profile = await getContractorProfile(session)
    if (!profile || profile.id !== task.contractor_id) return fail('This task is assigned to another contractor.')
  }

  const check = await validateEvidenceFile(file)
  if (!check.ok) return fail(check.error)

  const buffer = Buffer.from(await file.arrayBuffer())
  const storagePath = `repairs/${task.id}/${phase}-${randomUUID()}.${check.ext}`
  const { error: uploadError } = await admin.storage
    .from(BUCKET)
    .upload(storagePath, buffer, { contentType: check.mime, upsert: false })
  if (uploadError) return fail('Could not upload the photo.')

  const { error: insertError } = await admin.from('repair_evidence').insert({
    repair_task_id: task.id,
    report_id: task.report_id,
    uploaded_by: session.id,
    phase,
    storage_path: storagePath,
    file_name: file.name.slice(0, 200),
    mime_type: check.mime,
    file_size_bytes: buffer.byteLength,
    sha256: createHash('sha256').update(buffer).digest('hex'),
    note,
  })
  if (insertError) {
    await admin.storage.from(BUCKET).remove([storagePath])
    return fail('Could not save the evidence record.')
  }

  await logAudit('repair.evidence_upload', 'repair_task', task.id, task.report_id, { phase })
  revalidateAll(task.report_id)
  return { status: 'success', message: `${phase === 'after' ? 'After' : phase === 'before' ? 'Before' : 'Progress'} photo uploaded.` }
}

export async function completeRepairTaskAction(input: { taskId: string; note?: string }): Promise<FormState> {
  const loaded = await loadContractorTask(input.taskId)
  if ('error' in loaded) return fail(loaded.error ?? 'Not allowed.')
  const { admin, task, session } = loaded
  if (task.status !== 'in_progress') return fail('Start the task before marking it complete.')

  const { data: evidence } = await admin
    .from('repair_evidence')
    .select('id, phase')
    .eq('repair_task_id', task.id)
  const phases = new Set(((evidence ?? []) as { phase: string }[]).map((row) => row.phase))
  if (!phases.has('after')) return fail('Upload at least one after-repair photo before completing the task.')

  const now = new Date().toISOString()
  const { error } = await admin
    .from('repair_tasks')
    .update({ status: 'completed', completed_at: now })
    .eq('id', task.id)
  if (error) return fail('Could not complete the task.')

  // Awaiting confirmation, never auto-resolved: no citizen response is not proof of repair.
  await admin.from('road_reports').update({ status: 'awaiting_confirmation' }).eq('id', task.report_id)

  const before = ((evidence ?? []) as { id: string; phase: string }[]).find((row) => row.phase === 'before')
  const after = ((evidence ?? []) as { id: string; phase: string }[]).find((row) => row.phase === 'after')
  if (before && after) {
    await admin.from('repair_comparisons').insert({
      report_id: task.report_id,
      repair_task_id: task.id,
      before_evidence_id: before.id,
      after_evidence_id: after.id,
      status: 'pending_review',
      signals: { note: 'Before/after photos uploaded; human review required.' },
    })
  }

  await admin.from('complaint_updates').insert({
    report_id: task.report_id,
    status: 'awaiting_confirmation',
    title: 'Repair reported as completed',
    description: input.note?.trim() || 'The contractor submitted completion evidence. The reporter has been asked to confirm.',
    is_public: true,
    created_by: session.id,
  })

  const { data: report } = await admin.from('road_reports').select('reporter_id, complaint_id').eq('id', task.report_id).maybeSingle()
  if (report?.reporter_id) {
    await admin.from('notifications').insert({
      user_id: report.reporter_id,
      report_id: task.report_id,
      kind: 'repair_completed',
      title: `Confirm the repair for ${report.complaint_id}`,
      body: 'The contractor marked the repair complete. Please confirm or reopen the complaint.',
    })
  }

  await logAudit('repair.complete', 'repair_task', task.id, task.report_id, {})
  revalidateAll(task.report_id)
  return { status: 'success', message: 'Completion submitted. Awaiting citizen confirmation.' }
}

export async function reviewComparisonAction(input: {
  comparisonId: string
  verdict: 'verified' | 'inconclusive' | 'failed'
  note?: string
}): Promise<FormState> {
  const session = await requireStaff()
  const admin = createAdminClient()
  const { data: comparison } = await admin
    .from('repair_comparisons')
    .select('id, report_id, repair_task_id')
    .eq('id', input.comparisonId)
    .maybeSingle()
  if (!comparison) return fail('Comparison not found.')
  if (!['verified', 'inconclusive', 'failed'].includes(input.verdict)) return fail('Unknown verdict.')

  const status = input.verdict === 'inconclusive' ? 'inconclusive' : input.verdict === 'failed' ? 'failed' : 'human_verified'
  const { error } = await admin
    .from('repair_comparisons')
    .update({
      status,
      verdict: input.verdict,
      reviewed_by: session.id,
      reviewed_at: new Date().toISOString(),
      signals: { reviewer_note: input.note?.trim() || null },
    })
    .eq('id', comparison.id)
  if (error) return fail('Could not save the review.')

  await admin.from('complaint_updates').insert({
    report_id: comparison.report_id,
    status: 'repair_completed',
    title: input.verdict === 'verified' ? 'Before/after comparison verified' : input.verdict === 'failed' ? 'Before/after comparison did not show a repair' : 'Before/after comparison inconclusive',
    description: input.note?.trim() || null,
    is_public: true,
    created_by: session.id,
  })

  await logAudit('repair.comparison_review', 'repair_comparison', comparison.id, comparison.report_id, { verdict: input.verdict })
  revalidateAll(comparison.report_id)
  return { status: 'success', message: 'Comparison review saved.' }
}

/* ------------------------------------------------------------ authenticity */

export async function clearSuspicionAction(reportId: string, note?: string): Promise<FormState> {
  const session = await requireStaff()
  const admin = createAdminClient()
  const { data: report } = await admin
    .from('road_reports')
    .select('id, complaint_id, status, is_suspicious, review_status')
    .eq('id', reportId)
    .maybeSingle()
  if (!report) return fail('Complaint not found.')

  const { error } = await admin
    .from('road_reports')
    .update({ review_status: 'cleared', is_suspicious: false })
    .eq('id', reportId)
  if (error) return fail('Could not update the review status.')

  await admin.from('complaint_updates').insert({
    report_id: reportId,
    status: report.status,
    title: 'Authenticity review completed',
    description: note?.trim() || 'A reviewer checked the flagged evidence and cleared it for normal handling.',
    is_public: true,
    created_by: session.id,
  })
  await logAudit('report.clear_suspicion', 'road_report', reportId, reportId, {})
  revalidateAll(reportId)
  return { status: 'success', message: 'Suspicion cleared.' }
}

/* ---------------------------------------------------- submission packages */

export async function generateSubmissionPackageAction(reportId: string): Promise<FormState> {
  const session = await requireStaff()
  const admin = createAdminClient()
  const { data: report } = await admin
    .from('road_reports')
    .select(
      `id, complaint_id, category, description, severity, status, priority, latitude, longitude, address, landmark, city,
       ownership_status, reported_at, ai_detected_category, ai_confidence, ai_model_version,
       authority:authorities(id, name, code, contact_email, contact_phone),
       department:departments(id, name),
       segment:road_segments(id, name, road_code)`,
    )
    .eq('id', reportId)
    .maybeSingle()

  if (!report) return fail('Complaint not found.')
  const authority = report.authority as unknown as { id: string; name: string; code: string; contact_email: string | null; contact_phone: string | null } | null
  if (!authority) return fail('Route the complaint to an authority before generating a submission package.')

  const { data: updates } = await admin
    .from('complaint_updates')
    .select('status, title, description, created_at')
    .eq('report_id', reportId)
    .eq('is_public', true)
    .order('created_at', { ascending: true })
    .limit(20)

  const payload = {
    schema: 'infrapulse.authority_submission.v1',
    generated_at: new Date().toISOString(),
    generated_by: session.email ?? session.id,
    disclaimer:
      'Structured package for manual submission. InfraPulse has not transmitted this complaint to any government system, and the InfraPulse complaint ID is not an official government complaint ID.',
    complaint: {
      infrapulse_id: report.complaint_id,
      category: report.category,
      description: report.description,
      severity: report.severity,
      priority: report.priority,
      status: report.status,
      location: {
        latitude: report.latitude,
        longitude: report.longitude,
        address: report.address,
        landmark: report.landmark,
        city: report.city,
      },
      road_segment: report.segment,
      ownership_status: report.ownership_status,
      reported_at: report.reported_at,
      ai_assessment: {
        detected_category: report.ai_detected_category,
        confidence: report.ai_confidence,
        model_version: report.ai_model_version,
      },
    },
    authority: { name: authority.name, code: authority.code, email: authority.contact_email, phone: authority.contact_phone },
    department: report.department,
    timeline: updates ?? [],
  }

  const { data: pkg, error } = await admin
    .from('authority_submission_packages')
    .insert({ report_id: reportId, authority_id: authority.id, generated_by: session.id, format: 'json', payload })
    .select('id')
    .single()
  if (error || !pkg) return fail('Could not generate the submission package.')

  await logAudit('submission_package.generate', 'authority_submission_package', pkg.id, reportId, { authority_code: authority.code })
  revalidateAll(reportId)
  return { status: 'success', message: `Submission package generated for ${authority.name}. Submit it through the authority's official channel.` }
}

/* ---------------------------------------------------- sensors, SLA, data */

export async function promoteSensorEventsAction(): Promise<FormState> {
  await requireStaff()
  const admin = createAdminClient()
  const result = await promoteCorroboratedSensorEvents(admin)
  await admin.rpc('refresh_public_analytics', { p_city: CITY })
  revalidateAll()
  return {
    status: 'success',
    message:
      result.promoted > 0
        ? `${result.promoted} corroborated sensor cluster${result.promoted === 1 ? '' : 's'} promoted to complaints for review.`
        : `No new sensor clusters were eligible (${result.skipped} skipped).`,
  }
}

export async function runSlaEscalationAction(): Promise<FormState> {
  await requireAdmin()
  const admin = createAdminClient()
  const { data, error } = await admin.rpc('run_sla_escalation')
  if (error) return fail('Could not run the SLA check.')
  revalidateAll()
  const result = (data ?? {}) as { escalated?: number; reminded?: number }
  return {
    status: 'success',
    message: `SLA check finished: ${result.escalated ?? 0} escalated, ${result.reminded ?? 0} reminders sent.`,
  }
}

/** Links a contractor record to a registered user by email (admin only). */
export async function linkContractorUserAction(input: {
  contractorId: string
  userEmail: string
}): Promise<FormState> {
  await requireAdmin()
  const email = input.userEmail.trim().toLowerCase()
  if (!email) return fail('Enter the email of a registered user.')

  const admin = createAdminClient()
  const { data: profile } = await admin
    .from('user_profiles')
    .select('id, role, is_active, email')
    .ilike('email', email)
    .maybeSingle()
  if (!profile) return fail('No registered user matches that email.')

  await admin.from('contractors').update({ user_id: profile.id }).eq('id', input.contractorId)
  if (profile.role !== 'contractor') {
    await admin.from('user_profiles').update({ role: 'contractor' }).eq('id', profile.id)
  }
  await logAudit('contractor.link_user', 'contractor', input.contractorId, null, { user_id: profile.id })
  revalidatePath('/admin/repairs')
  return { status: 'success', message: 'Contractor record linked to the user.' }
}
