import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  Clock3,
  Copy,
  MapPin,
  Phone,
  ShieldAlert,
  Sparkles,
  UserRound,
} from 'lucide-react'
import { KeyValue, SectionCard } from '@/components/layout-kit'
import { SeverityBadge, StatusBadge } from '@/components/status-badge'
import { CategoryIcon } from '@/components/category-icon'
import { ReviewPanel } from '@/components/admin/review-panel'
import { requireStaff } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import {
  AI_STATUS_LABELS,
  CATEGORY_LABELS,
  OWNERSHIP_LABELS,
  SEVERITY_LABELS,
  formatDateTime,
  isAdminRole,
  timeAgo,
  type Category,
  type ReportStatus,
  type Severity,
} from '@/lib/domain'

export const metadata: Metadata = {
  title: 'Review complaint',
  description: 'Verify, assign and update a road damage complaint.',
}

type DetailReport = {
  id: string
  complaint_id: string
  reporter_id: string | null
  category: Category
  description: string
  severity: Severity
  status: ReportStatus
  latitude: number
  longitude: number
  address: string | null
  landmark: string | null
  ownership_status: string
  is_public: boolean
  is_suspicious: boolean
  suspicious_reason: string | null
  ai_status: string
  ai_detected_category: string | null
  ai_confidence: number | null
  ai_severity: Severity | null
  ai_model_version: string | null
  ai_processed_at: string | null
  rejection_reason: string | null
  reported_at: string
  resolved_at: string | null
  authority_id: string | null
  department_id: string | null
  authority: { id: string; name: string; code: string } | null
  department: { id: string; name: string } | null
  segment: { id: string; name: string; road_code: string | null } | null
}

type EvidenceRow = {
  id: string
  storage_path: string
  file_name: string | null
  mime_type: string
  captured_at: string | null
}

type UpdateRow = {
  id: string
  status: ReportStatus
  title: string
  description: string | null
  is_public: boolean
  created_at: string
}

type AssignmentRow = {
  id: string
  status: string
  note: string | null
  assigned_at: string
  authority: { name: string } | null
  department: { name: string } | null
}

export default async function AdminComplaintDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const session = await requireStaff('/admin/complaints')
  const { id } = await params
  const admin = createAdminClient()

  const { data: reportRow } = await admin
    .from('road_reports')
    .select(
      `id, complaint_id, reporter_id, category, description, severity, status,
       latitude, longitude, address, landmark, ownership_status, is_public, is_suspicious,
       suspicious_reason, ai_status, ai_detected_category, ai_confidence, ai_severity,
       ai_model_version, ai_processed_at, rejection_reason, reported_at, resolved_at,
       authority_id, department_id,
       authority:authorities(id, name, code),
       department:departments(id, name),
       segment:road_segments(id, name, road_code)`,
    )
    .eq('id', id)
    .maybeSingle()

  if (!reportRow) notFound()
  const report = reportRow as unknown as DetailReport

  const [
    evidenceResult,
    updatesResult,
    assignmentsResult,
    authoritiesResult,
    departmentsResult,
    reporterResult,
  ] = await Promise.all([
    admin
      .from('damage_evidence')
      .select('id, storage_path, file_name, mime_type, captured_at')
      .eq('report_id', id)
      .order('created_at', { ascending: true }),
    admin
      .from('complaint_updates')
      .select('id, status, title, description, is_public, created_at')
      .eq('report_id', id)
      .order('created_at', { ascending: true }),
    admin
      .from('complaint_assignments')
      .select(
        'id, status, note, assigned_at, authority:authorities(name), department:departments(name)',
      )
      .eq('report_id', id)
      .order('assigned_at', { ascending: false }),
    admin.from('authorities').select('id, name, code').eq('is_active', true).order('name'),
    admin.from('departments').select('id, authority_id, name').eq('is_active', true).order('name'),
    report.reporter_id
      ? admin
          .from('user_profiles')
          .select('full_name, phone')
          .eq('id', report.reporter_id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ])

  const evidence = (evidenceResult.data ?? []) as EvidenceRow[]
  const updates = (updatesResult.data ?? []) as unknown as UpdateRow[]
  const assignments = (assignmentsResult.data ?? []) as unknown as AssignmentRow[]
  const authorities = (authoritiesResult.data ?? []) as { id: string; name: string; code: string }[]
  const departments = (departmentsResult.data ?? []) as {
    id: string
    authority_id: string
    name: string
  }[]
  const reporter = reporterResult.data as { full_name: string | null; phone: string | null } | null

  const signedUrlByPath = new Map<string, string>()
  if (evidence.length > 0) {
    const { data: signed } = await admin.storage
      .from('report-evidence')
      .createSignedUrls(
        evidence.map((item) => item.storage_path),
        60 * 60 * 2,
      )
    for (const item of signed ?? []) {
      if (item.signedUrl && item.path) signedUrlByPath.set(item.path, item.signedUrl)
    }
  }

  const mapHref = `/map?complaint=${encodeURIComponent(report.complaint_id)}`

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/admin/complaints"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Complaint queue
        </Link>

        <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-heading text-2xl font-semibold text-ink">
                {CATEGORY_LABELS[report.category]}
              </h1>
              <StatusBadge status={report.status} />
              <SeverityBadge severity={report.severity} />
              {report.is_suspicious && (
                <span className="inline-flex items-center gap-1 rounded-full bg-warning/10 px-2 py-0.5 text-[11px] font-semibold text-warning ring-1 ring-warning/25 ring-inset">
                  <ShieldAlert className="size-3" aria-hidden="true" />
                  Flagged for review
                </span>
              )}
            </div>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
              <span className="tabular font-mono text-xs font-semibold text-foreground">
                {report.complaint_id}
              </span>
              <span>{formatDateTime(report.reported_at)}</span>
              <span>{timeAgo(report.reported_at)}</span>
            </p>
          </div>

          <Link
            href={`/complaints/${report.id}`}
            className="text-sm font-semibold text-brand hover:underline"
          >
            View citizen-facing page
          </Link>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.55fr_1fr]">
        <div className="space-y-5">
          <SectionCard title="What the citizen reported">
            <p className="text-sm leading-relaxed text-foreground">{report.description}</p>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2">
              <KeyValue label="Address">
                <span className="inline-flex items-start gap-1.5">
                  <MapPin className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                  {report.address || 'Not provided'}
                </span>
              </KeyValue>
              <KeyValue label="Landmark">{report.landmark || 'Not provided'}</KeyValue>
              <KeyValue label="Road segment">
                {report.segment?.name ? (
                  <>
                    {report.segment.name}
                    {report.segment.road_code ? ` (${report.segment.road_code})` : ''}
                  </>
                ) : (
                  'Not matched to a road'
                )}
              </KeyValue>
              <KeyValue label="Coordinates">
                <span className="tabular font-mono text-xs">
                  {report.latitude.toFixed(5)}, {report.longitude.toFixed(5)}
                </span>
                <Link href={mapHref} className="ml-2 text-xs font-semibold text-brand hover:underline">
                  Open on map
                </Link>
              </KeyValue>
            </dl>
          </SectionCard>

          <SectionCard
            title={`Evidence (${evidence.length})`}
            description="Photos and metadata submitted with the complaint."
          >
            {evidence.length === 0 ? (
              <p className="text-sm text-muted-foreground">No evidence files were attached.</p>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2">
                {evidence.map((item) => {
                  const url = signedUrlByPath.get(item.storage_path)
                  return (
                    <li key={item.id} className="overflow-hidden rounded-lg border border-border bg-muted/40">
                      {url ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={url}
                          alt={item.file_name || 'Citizen submitted road damage photo'}
                          className="aspect-[4/3] w-full object-cover"
                        />
                      ) : (
                        <div className="flex aspect-[4/3] items-center justify-center text-muted-foreground">
                          <CategoryIcon category={report.category} className="size-8" />
                        </div>
                      )}
                      <div className="flex items-center justify-between gap-2 px-3 py-2 text-xs text-muted-foreground">
                        <span className="truncate">{item.file_name || 'Evidence photo'}</span>
                        <span className="shrink-0">{item.captured_at ? timeAgo(item.captured_at) : ''}</span>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </SectionCard>

          <SectionCard title="AI screening" description="Automated damage and authenticity signals.">
            <dl className="grid gap-4 sm:grid-cols-2">
              <KeyValue label="Status">
                {AI_STATUS_LABELS[report.ai_status] ?? report.ai_status}
              </KeyValue>
              <KeyValue label="Detected type">
                {report.ai_detected_category
                  ? (CATEGORY_LABELS[report.ai_detected_category as Category] ?? report.ai_detected_category)
                  : '—'}
              </KeyValue>
              <KeyValue label="Confidence">
                {typeof report.ai_confidence === 'number'
                  ? `${Math.round(report.ai_confidence * 100)}%`
                  : '—'}
              </KeyValue>
              <KeyValue label="AI severity">
                {report.ai_severity ? SEVERITY_LABELS[report.ai_severity] : '—'}
              </KeyValue>
              <KeyValue label="Model">{report.ai_model_version || '—'}</KeyValue>
              <KeyValue label="Processed">{formatDateTime(report.ai_processed_at)}</KeyValue>
            </dl>
            {report.is_suspicious && report.suspicious_reason && (
              <div className="mt-4 flex items-start gap-2 rounded-lg bg-warning/10 px-3 py-2.5 text-sm text-warning">
                <Sparkles className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>{report.suspicious_reason}</span>
              </div>
            )}
            {report.rejection_reason && (
              <p className="mt-3 text-xs text-muted-foreground">
                Recorded rejection reason: {report.rejection_reason}
              </p>
            )}
          </SectionCard>

          <SectionCard
            title="Timeline"
            description="Updates visible on the complaint, newest last."
            bodyClassName="px-5 py-4"
          >
            {updates.length === 0 ? (
              <p className="text-sm text-muted-foreground">No updates posted yet.</p>
            ) : (
              <ol className="relative space-y-4 border-l border-border pl-5">
                {updates.map((update) => (
                  <li key={update.id} className="relative">
                    <span
                      className="absolute top-1.5 -left-[1.4rem] flex size-3 items-center justify-center rounded-full border-2 border-card bg-brand"
                      aria-hidden="true"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-foreground">{update.title}</p>
                      {!update.is_public && (
                        <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                          Internal
                        </span>
                      )}
                    </div>
                    {update.description && (
                      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                        {update.description}
                      </p>
                    )}
                    <p className="mt-1 text-xs text-muted-foreground">
                      <StatusBadge status={update.status} showDot={false} className="mr-2 align-middle" />
                      {formatDateTime(update.created_at)}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </SectionCard>
        </div>

        <div className="space-y-5">
          <SectionCard title="Assignment">
            <dl className="space-y-4">
              <KeyValue label="Authority">
                <span className="inline-flex items-center gap-1.5">
                  <Building2 className="size-3.5 text-muted-foreground" aria-hidden="true" />
                  {report.authority ? `${report.authority.name} (${report.authority.code})` : 'Not assigned'}
                </span>
              </KeyValue>
              <KeyValue label="Department">{report.department?.name || 'Not specified'}</KeyValue>
              <KeyValue label="Ownership">
                {OWNERSHIP_LABELS[report.ownership_status] ?? report.ownership_status}
              </KeyValue>
              <KeyValue label="Publicly visible">{report.is_public ? 'Yes' : 'No'}</KeyValue>
            </dl>

            {assignments.length > 0 && (
              <div className="mt-4 border-t border-border pt-3">
                <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                  Assignment history
                </p>
                <ul className="mt-2 space-y-2">
                  {assignments.map((assignment) => (
                    <li key={assignment.id} className="text-xs leading-relaxed text-muted-foreground">
                      <span className="font-medium text-foreground">
                        {assignment.authority?.name ?? 'Authority removed'}
                      </span>
                      {assignment.department ? ` · ${assignment.department.name}` : ''} ·{' '}
                      {assignment.status} · {timeAgo(assignment.assigned_at)}
                      {assignment.note && <span className="block">“{assignment.note}”</span>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </SectionCard>

          <SectionCard title="Reporter">
            {report.reporter_id && reporter ? (
              <dl className="space-y-4">
                <KeyValue label="Name">
                  <span className="inline-flex items-center gap-1.5">
                    <UserRound className="size-3.5 text-muted-foreground" aria-hidden="true" />
                    {reporter.full_name || 'Citizen'}
                  </span>
                </KeyValue>
                <KeyValue label="Phone">
                  <span className="inline-flex items-center gap-1.5">
                    <Phone className="size-3.5 text-muted-foreground" aria-hidden="true" />
                    {reporter.phone || 'Not shared'}
                  </span>
                </KeyValue>
                <KeyValue label="Complaint filed">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock3 className="size-3.5 text-muted-foreground" aria-hidden="true" />
                    {formatDateTime(report.reported_at)}
                  </span>
                </KeyValue>
              </dl>
            ) : (
              <p className="text-sm text-muted-foreground">Submitted anonymously or by a former account.</p>
            )}
          </SectionCard>

          {report.status === 'resolved' && report.resolved_at && (
            <div className="flex items-start gap-2 rounded-xl border border-success/25 bg-success/10 px-4 py-3 text-sm text-success">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>Repair confirmed and closed on {formatDateTime(report.resolved_at)}.</span>
            </div>
          )}
        </div>
      </div>

      <ReviewPanel
        reportId={report.id}
        currentStatus={report.status}
        authorities={authorities}
        departments={departments}
        currentAuthorityId={report.authority_id}
        currentDepartmentId={report.department_id}
        canAdminister={isAdminRole(session.profile.role)}
      />

      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Copy className="size-3.5" aria-hidden="true" />
        Internal reference: {report.complaint_id}
      </div>
    </div>
  )
}
