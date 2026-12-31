'use server'

import { revalidatePath } from 'next/cache'
import { requireAdmin, requireStaff } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import {
  ADMIN_ONLY_REVIEW_STATUSES,
  CITY,
  ROLES,
  STAFF_REVIEW_STATUSES,
  canReviewerSetStatus,
  isAdminRole,
  type ReportStatus,
  type Role,
} from '@/lib/domain'
import { assignComplaintInputSchema, reviewComplaintSchema, roleChangeSchema } from '@/lib/validation'
import { fail, firstError, type FormState } from '@/lib/forms'

const REVIEWABLE_STATUSES: ReportStatus[] = [
  ...STAFF_REVIEW_STATUSES,
  ...ADMIN_ONLY_REVIEW_STATUSES,
]

const EARLY_STATUSES: ReportStatus[] = [
  'submitted',
  'ai_verification',
  'pending_review',
  'verified',
  'on_hold',
  'reopened',
  'escalated',
]

const OPEN_STATUSES: ReportStatus[] = [
  'submitted',
  'ai_verification',
  'pending_review',
  'verified',
  'authority_assigned',
  'in_progress',
  'reopened',
  'on_hold',
  'escalated',
]

 async function logAudit(
  action: string,
  entityType: string,
  entityId: string,
  reportId: string | null,
  metadata: Record<string, unknown>,
) {
  const supabase = await createClient()
  const { error } = await supabase.rpc('log_audit_event', {
    p_action: action,
    p_entity_type: entityType,
    p_entity_id: entityId,
    p_report_id: reportId,
    p_metadata: metadata,
  })
  if (error) console.log('[v0] audit log failed:', error.message)
}

function revalidateComplaint(reportId: string) {
  revalidatePath('/admin')
  revalidatePath('/admin/complaints')
  revalidatePath(`/admin/complaints/${reportId}`)
  revalidatePath('/complaints')
  revalidatePath(`/complaints/${reportId}`)
  revalidatePath('/map')
  revalidatePath('/')
}

export async function reviewComplaintAction(input: {
  reportId: string
  status: ReportStatus
  title: string
  description?: string
  isPublic?: boolean
}): Promise<FormState> {
  const session = await requireStaff()
  const parsed = reviewComplaintSchema.safeParse(input)
  if (!parsed.success) {
    return fail('Check the review details.', firstError(parsed.error.issues))
  }
  const { reportId, status, title, description, isPublic } = parsed.data

  if (!REVIEWABLE_STATUSES.includes(status)) {
    return fail('That status cannot be set from the review console.')
  }
  if (ADMIN_ONLY_REVIEW_STATUSES.includes(status) && !isAdminRole(session.profile.role)) {
    return fail('Only an administrator can reject a complaint, mark it duplicate or close it as resolved.')
  }

  const admin = createAdminClient()
  const { data: report } = await admin
    .from('road_reports')
    .select('id, complaint_id, reporter_id, status')
    .eq('id', reportId)
    .maybeSingle()

  if (!report) return fail('Complaint not found.')
  if (report.status === status) {
    return fail('The complaint is already in that status. Pick a different action.')
  }
  if (!canReviewerSetStatus(report.status, status)) {
    return fail(
      `A complaint that is "${report.status.replace(/_/g, ' ')}" cannot move straight to "${status.replace(/_/g, ' ')}". Reopen it first or pick a valid next stage.`,
    )
  }

  const now = new Date().toISOString()
  const patch: Record<string, unknown> = { status }

  if (status === 'resolved') patch.resolved_at = now
  else if (OPEN_STATUSES.includes(status)) patch.resolved_at = null

  if (status === 'rejected') patch.rejection_reason = description?.trim() || 'Rejected during review'

  const { error } = await admin.from('road_reports').update(patch).eq('id', reportId)
  if (error) {
    console.log('[v0] status update failed:', error.message)
    return fail('Could not update the complaint. Try again.')
  }

  const cleanDescription = description?.trim() || null

  await admin.from('complaint_updates').insert({
    report_id: reportId,
    status,
    title: title.slice(0, 160),
    description: cleanDescription,
    is_public: isPublic !== false,
    created_by: session.id,
  })

  if (report.reporter_id) {
    await admin.from('notifications').insert({
      user_id: report.reporter_id,
      report_id: reportId,
      title: `Complaint ${report.complaint_id}: ${title.slice(0, 90)}`,
      body: isPublic === false ? 'Your complaint was updated.' : cleanDescription,
    })
  }

  await logAudit('report.status_change', 'road_report', reportId, reportId, {
    complaint_id: report.complaint_id,
    from: report.status,
    to: status,
  })

  if (status === 'resolved' || status === 'rejected' || status === 'duplicate') {
    await admin.rpc('refresh_public_analytics', { p_city: CITY })
  }

  revalidateComplaint(reportId)
  return { status: 'success', message: `Complaint moved to ${status.replace(/_/g, ' ')}.` }
}

export async function assignComplaintAction(input: {
  reportId: string
  authorityId: string
  departmentId: string | null
  note?: string
}): Promise<FormState> {
  const session = await requireStaff()
  const parsed = assignComplaintInputSchema.safeParse(input)
  if (!parsed.success) {
    return fail('Choose a valid authority and department.', firstError(parsed.error.issues))
  }
  const { reportId, authorityId, note } = parsed.data
  const departmentId = parsed.data.departmentId || null

  const admin = createAdminClient()
  const [{ data: report }, { data: authority }] = await Promise.all([
    admin
      .from('road_reports')
      .select('id, complaint_id, reporter_id, status, authority_id, department_id')
      .eq('id', reportId)
      .maybeSingle(),
    admin.from('authorities').select('id, name, code, is_active').eq('id', authorityId).maybeSingle(),
  ])

  if (!report) return fail('Complaint not found.')
  if (!authority || !authority.is_active) return fail('That authority is not available.')
  if (['resolved', 'rejected', 'duplicate'].includes(report.status)) {
    return fail('Closed complaints cannot be reassigned. Reopen it first.')
  }
  if (departmentId) {
    const { data: department } = await admin
      .from('departments')
      .select('id, authority_id')
      .eq('id', departmentId)
      .maybeSingle()
    if (!department || department.authority_id !== authority.id) {
      return fail('The chosen department does not belong to that authority.')
    }
  }

  const now = new Date().toISOString()

  await admin
    .from('complaint_assignments')
    .update({ status: 'reassigned', completed_at: now })
    .eq('report_id', reportId)
    .eq('status', 'active')

  const { error: assignmentError } = await admin.from('complaint_assignments').insert({
    report_id: reportId,
    authority_id: authorityId,
    department_id: departmentId,
    assigned_by: session.id,
    note: note?.trim() || null,
    status: 'active',
  })

  if (assignmentError) {
    console.log('[v0] assignment insert failed:', assignmentError.message)
    return fail('Could not record the assignment. Try again.')
  }

  // Only advance the status from the early stages; reassigning a complaint that
  // is already in progress must not move it backwards.
  const nextStatus = EARLY_STATUSES.includes(report.status as ReportStatus) ? 'authority_assigned' : report.status

  const { error: reportError } = await admin
    .from('road_reports')
    .update({
      authority_id: authorityId,
      department_id: departmentId,
      ownership_status: 'verified',
      status: nextStatus,
    })
    .eq('id', reportId)

  if (reportError) {
    console.log('[v0] report assignment update failed:', reportError.message)
    return fail('Could not update the complaint. Try again.')
  }

  await admin.from('complaint_updates').insert({
    report_id: reportId,
    status: nextStatus,
    title: `Assigned to ${authority.name}`,
    description:
      note?.trim() ||
      `${authority.name} (${authority.code}) now owns this complaint and will schedule an inspection.`,
    is_public: true,
    created_by: session.id,
  })

  if (report.reporter_id) {
    await admin.from('notifications').insert({
      user_id: report.reporter_id,
      report_id: reportId,
      title: `Complaint ${report.complaint_id} assigned to ${authority.name}`,
      body: 'The road-owning authority has been notified and will inspect the reported damage.',
    })
  }

  await logAudit('report.assign', 'road_report', reportId, reportId, {
    complaint_id: report.complaint_id,
    authority_id: authorityId,
    authority_code: authority.code,
    department_id: departmentId,
  })

  revalidateComplaint(reportId)
  return { status: 'success', message: `Assigned to ${authority.name}.` }
}

export async function setUserRoleAction(userId: string, role: Role): Promise<FormState> {
  const session = await requireAdmin()
  const parsed = roleChangeSchema.safeParse({ userId, role })
  if (!parsed.success) {
    return fail('That role change is not valid.', firstError(parsed.error.issues))
  }
  if (!ROLES.includes(role)) return fail('Unknown role.')

  if (userId === session.id) return fail('You cannot change your own role.')

  const elevated = role === 'admin' || role === 'super_admin'
  if (elevated && session.profile.role !== 'super_admin') {
    return fail('Only a super admin can grant admin access.')
  }

  const admin = createAdminClient()
  const { data: target } = await admin
    .from('user_profiles')
    .select('id, role, full_name, is_active')
    .eq('id', userId)
    .maybeSingle()

  if (!target) return fail('User not found.')
  if ((target.role === 'super_admin' || target.role === 'admin') && session.profile.role !== 'super_admin') {
    return fail('Only a super admin can change another admin.')
  }

  const { error } = await admin.from('user_profiles').update({ role }).eq('id', userId)
  if (error) return fail('Could not update the role. Try again.')

  await logAudit('user.role_change', 'user_profile', userId, null, {
    from: target.role,
    to: role,
  })

  revalidatePath('/admin/users')
  return { status: 'success', message: `Role updated to ${role.replace(/_/g, ' ')}.` }
}

export async function setUserActiveAction(userId: string, isActive: boolean): Promise<FormState> {
  const session = await requireAdmin()
  if (typeof userId !== 'string' || !userId) return fail('User not found.')
  if (typeof isActive !== 'boolean') return fail('Invalid account state.')
  if (userId === session.id) return fail('You cannot disable your own account.')

  const admin = createAdminClient()
  const { data: target } = await admin
    .from('user_profiles')
    .select('id, role')
    .eq('id', userId)
    .maybeSingle()

  if (!target) return fail('User not found.')
  if (target.role === 'super_admin' && session.profile.role !== 'super_admin') {
    return fail('Only a super admin can change another super admin.')
  }

  const { error } = await admin.from('user_profiles').update({ is_active: isActive }).eq('id', userId)
  if (error) return fail('Could not update the account. Try again.')

  await logAudit(isActive ? 'user.enable' : 'user.disable', 'user_profile', userId, null, {
    role: target.role,
  })

  revalidatePath('/admin/users')
  return { status: 'success', message: isActive ? 'Account enabled.' : 'Account disabled.' }
}

export async function setAuthorityActiveAction(authorityId: string, isActive: boolean): Promise<FormState> {
  await requireAdmin()
  if (typeof authorityId !== 'string' || !authorityId || typeof isActive !== 'boolean') {
    return fail('That authority update is not valid.')
  }
  const admin = createAdminClient()

  const { data: authority } = await admin
    .from('authorities')
    .select('id, name, code, is_active')
    .eq('id', authorityId)
    .maybeSingle()

  if (!authority) return fail('Authority not found.')

  const { error } = await admin.from('authorities').update({ is_active: isActive }).eq('id', authorityId)
  if (error) return fail('Could not update the authority. Try again.')

  await logAudit(isActive ? 'authority.activate' : 'authority.deactivate', 'authority', authorityId, null, {
    code: authority.code,
  })

  revalidatePath('/admin/authorities')
  return { status: 'success', message: isActive ? `${authority.name} activated.` : `${authority.name} deactivated.` }
}
