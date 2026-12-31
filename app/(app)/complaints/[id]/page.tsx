import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import {
  Building2,
  Camera,
  CheckCircle2,
  ChevronLeft,
  Clock3,
  Copy,
  FileImage,
  Flag,
  Gavel,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { SeverityBadge, StatusBadge } from '@/components/status-badge'
import { CategoryIcon } from '@/components/category-icon'
import { KeyValue, SectionCard } from '@/components/layout-kit'
import { ResolutionConfirm } from '@/components/complaints/resolution-confirm'
import { getContractorProfile, getSession } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import {
  AI_STATUS_LABELS,
  CATEGORY_LABELS,
  OWNERSHIP_LABELS,
  SEVERITY_LABELS,
  formatBytes,
  formatDateTime,
  formatHours,
  isStaffRole,
  timeAgo,
  type Category,
  type ReportStatus,
  type Severity,
} from '@/lib/domain'

type DetailReport = {
  id: string
  complaint_id: string
  reporter_id: string | null
  category: Category
  description: string
  severity: Severity
  status: ReportStatus
  priority: string
  latitude: number
  longitude: number
  location_accuracy_m: number | null
  address: string | null
  landmark: string | null
  city: string
  ownership_status: string
  is_public: boolean
  is_suspicious: boolean
  suspicious_reason: string | null
  ai_status: string
  ai_detected_category: Category | null
  ai_confidence: number | null
  ai_severity: Severity | null
  ai_model_version: string | null
  ai_processed_at: string | null
  reported_at: string
  resolved_at: string | null
  created_at: string
  updated_at: string
  authority: { id: string; name: string; code: string | null } | null
  department: { id: string; name: string } | null
  zone: { id: string; name: string } | null
  segment: { id: string; name: string; road_code: string | null } | null
}

type EvidenceRow = {
  id: string
  storage_path: string
  file_name: string | null
  mime_type: string
  file_size_bytes: number
  captured_at: string | null
  source: string
  created_at: string
  sha256: string
}

type VerificationRow = {
  evidence_id: string
  status: string
  road_scene_detected: boolean | null
  duplicate_detected: boolean
  exact_duplicate: boolean
  metadata_consistent: boolean | null
  suspicion_score: number | null
  suspicion_reasons: string[] | null
}

type UpdateRow = {
  id: string
  status: ReportStatus
  title: string
  description: string | null
  is_public: boolean
  created_at: string
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}): Promise<Metadata> {
  const { id } = await params
  return {
    title: `Complaint ${id.slice(0, 8)}`,
    robots: { index: false, follow: false },
  }
}

export default async function ComplaintDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ new?: string }>
}) {
  const [{ id }, query, session] = await Promise.all([params, searchParams, getSession()])
  if (!session) redirect(`/login?next=${encodeURIComponent(`/complaints/${id}`)}`)

  const admin = createAdminClient()

  const { data: reportRow } = await admin
    .from('road_reports')
    .select(
      `id, complaint_id, reporter_id, category, description, severity, status, priority,
       latitude, longitude, location_accuracy_m, address, landmark, city, ownership_status,
       is_public, is_suspicious, suspicious_reason, ai_status, ai_detected_category, ai_confidence,
       ai_severity, ai_model_version, ai_processed_at, reported_at, resolved_at, created_at, updated_at,
       authority:authorities(id, name, code),
       department:departments(id, name),
       zone:maintenance_zones(id, name),
       segment:road_segments(id, name, road_code)`,
    )
    .eq('id', id)
    .maybeSingle()

  if (!reportRow) notFound()
  const report = reportRow as unknown as DetailReport

  const isOwner = report.reporter_id === session.id
  const isStaff = isStaffRole(session.profile.role)

  // Contractors only see complaints they have a repair task for — not every
  // complaint in the city, and never private reports or internal notes.
  let isAssignedContractor = false
  if (!isOwner && !isStaff && session.profile.role === 'contractor') {
    const contractorProfile = await getContractorProfile(session)
    if (contractorProfile) {
      const { data: assignedTask } = await admin
        .from('repair_tasks')
        .select('id')
        .eq('report_id', id)
        .eq('contractor_id', contractorProfile.id)
        .limit(1)
        .maybeSingle()
      isAssignedContractor = Boolean(assignedTask)
    }
  }

  const isPrivileged = isOwner || isStaff || isAssignedContractor

  if (!isPrivileged && !report.is_public) notFound()

  const [{ data: evidenceRows }, { data: verificationRows }, { data: updateRows }, { data: duplicateRows }] =
    await Promise.all([
      admin
        .from('damage_evidence')
        .select('id, storage_path, file_name, mime_type, file_size_bytes, captured_at, source, created_at, sha256')
        .eq('report_id', id)
        .order('created_at', { ascending: true }),
      admin
        .from('image_verification_results')
        .select(
          'evidence_id, status, road_scene_detected, duplicate_detected, exact_duplicate, metadata_consistent, suspicion_score, suspicion_reasons',
        )
        .eq('report_id', id),
      admin
        .from('complaint_updates')
        .select('id, status, title, description, is_public, created_at')
        .eq('report_id', id)
        .order('created_at', { ascending: true }),
      isPrivileged
        ? admin
            .from('duplicate_report_groups')
            .select('canonical_report_id, reason, canonical:canonical_report_id(complaint_id)')
            .eq('report_id', id)
            .limit(1)
        : Promise.resolve({ data: [] as never[] }),
    ])

  const evidence = (evidenceRows ?? []) as EvidenceRow[]
  const verificationByEvidence = new Map<string, VerificationRow>()
  for (const row of (verificationRows ?? []) as VerificationRow[]) {
    verificationByEvidence.set(row.evidence_id, row)
  }

  const updates = ((updateRows ?? []) as UpdateRow[]).filter((row) => isPrivileged || row.is_public)
  const duplicate = ((duplicateRows ?? []) as unknown as {
    canonical_report_id: string
    reason: string | null
    canonical: { complaint_id: string } | null
  }[])[0]

  let signedUrls: Record<string, string> = {}
  if (evidence.length > 0) {
    const { data: signed } = await admin.storage
      .from('report-evidence')
      .createSignedUrls(
        evidence.map((item) => item.storage_path),
        60 * 60 * 24,
      )
    signedUrls = Object.fromEntries(
      (signed ?? []).filter((item) => item.signedUrl).map((item) => [item.path ?? '', item.signedUrl as string]),
    )
  }

  const canConfirm = isOwner && ['repair_completed', 'awaiting_confirmation'].includes(report.status)
  const verification = evidence.length > 0 ? verificationByEvidence.get(evidence[0].id) : undefined
  const resolutionHours =
    report.resolved_at && report.reported_at
      ? (new Date(report.resolved_at).getTime() - new Date(report.reported_at).getTime()) / 3_600_000
      : null

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/complaints"
          className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
          All complaints
        </Link>
        {isStaff && (
          <Link
            href={`/admin/complaints/${report.id}`}
            className="text-sm font-medium text-brand hover:underline"
          >
            Open in review console
          </Link>
        )}
      </div>

      {query.new === '1' && (
        <div className="flex items-start gap-3 rounded-xl border border-teal/30 bg-teal/5 px-4 py-3.5">
          <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-teal" aria-hidden="true" />
          <div className="text-sm leading-relaxed text-foreground">
            <p className="font-semibold">Complaint {report.complaint_id} submitted.</p>
            <p className="text-muted-foreground">
              Automated screening has run on your photos. A reviewer will verify it before it moves to{' '}
              {report.authority?.code ?? report.authority?.name ?? 'the road authority'}.
            </p>
          </div>
        </div>
      )}

      <header className="rounded-xl border border-border bg-card px-5 py-5 shadow-[0_1px_2px_rgba(16,27,45,0.04)] sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="tabular font-mono text-xs font-semibold tracking-wide text-muted-foreground">
                {report.complaint_id}
              </span>
              <StatusBadge status={report.status} />
              <SeverityBadge severity={report.severity} />
            </div>
            <h1 className="mt-3 flex items-start gap-2.5 font-heading text-2xl font-semibold text-balance text-ink sm:text-3xl">
              <CategoryIcon category={report.category} className="mt-1.5 size-6 shrink-0 text-brand" />
              {CATEGORY_LABELS[report.category]}
            </h1>
            <p className="mt-2 flex items-start gap-1.5 text-sm text-muted-foreground">
              <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>
                {report.address || report.landmark || `${report.latitude.toFixed(5)}, ${report.longitude.toFixed(5)}`}
                {report.city ? `, ${report.city}` : ''}
              </span>
            </p>
          </div>
          <div className="text-right text-xs text-muted-foreground">
            <p>Reported {formatDateTime(report.reported_at)}</p>
            <p className="mt-0.5">{timeAgo(report.reported_at)}</p>
          </div>
        </div>
        <p className="mt-4 max-w-3xl text-sm leading-relaxed text-pretty text-foreground/90">
          {report.description}
        </p>
      </header>

      {isOwner && canConfirm && (
        <SectionCard
          title="Is the road fixed?"
          description="Your confirmation closes this complaint. If the repair is incomplete, reopen it for the authority."
        >
          <ResolutionConfirm reportId={report.id} />
        </SectionCard>
      )}

      {report.is_suspicious && isPrivileged && (
        <div className="flex items-start gap-3 rounded-xl border border-warning/30 bg-warning/5 px-4 py-3.5 text-sm">
          <ShieldAlert className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden="true" />
          <div>
            <p className="font-semibold text-foreground">Authenticity flag raised during screening</p>
            <p className="mt-0.5 leading-relaxed text-muted-foreground">
              {report.suspicious_reason ?? 'A reviewer needs to look at the evidence manually.'}
            </p>
          </div>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-5">
          <SectionCard
            title="Evidence"
            description={`${evidence.length} ${evidence.length === 1 ? 'photo' : 'photos'} attached to this complaint`}
          >
            {evidence.length === 0 ? (
              <p className="text-sm text-muted-foreground">No photos were stored for this complaint.</p>
            ) : (
              <ul className="grid gap-4 sm:grid-cols-2">
                {evidence.map((item, index) => {
                  const url = signedUrls[item.storage_path]
                  const result = verificationByEvidence.get(item.id)
                  return (
                    <li key={item.id} className="overflow-hidden rounded-xl border border-border bg-muted/40">
                      <div className="relative aspect-4/3 w-full bg-muted">
                        {url ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={url}
                            alt={`Evidence ${index + 1}: ${item.file_name ?? 'road damage photo'}`}
                            className="size-full object-cover"
                          />
                        ) : (
                          <div className="flex size-full items-center justify-center text-muted-foreground">
                            <FileImage className="size-8" aria-hidden="true" />
                          </div>
                        )}
                        <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-ink/80 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-white uppercase">
                          {item.source === 'camera' ? (
                            <Camera className="size-3" aria-hidden="true" />
                          ) : null}
                          {item.source === 'camera' ? 'Camera' : 'Gallery'}
                        </span>
                        {result?.exact_duplicate && (
                          <span className="absolute top-2 right-2 rounded-full bg-critical px-2 py-0.5 text-[10px] font-semibold text-white uppercase">
                            Duplicate
                          </span>
                        )}
                      </div>
                      <div className="space-y-1 px-3 py-2.5 text-xs text-muted-foreground">
                        <p className="tabular">
                          {item.captured_at ? `Captured ${formatDateTime(item.captured_at)}` : 'Capture time not recorded'}
                        </p>
                        <p className="flex flex-wrap gap-x-2">
                          <span>{formatBytes(item.file_size_bytes)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{item.mime_type.replace('image/', '').toUpperCase()}</span>
                          {result?.suspicion_score != null && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>Authenticity score {100 - Math.round(result.suspicion_score)}/100</span>
                            </>
                          )}
                        </p>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}

            {verification && (verification.suspicion_reasons?.length ?? 0) > 0 && (
              <div className="mt-4 rounded-lg border border-warning/30 bg-warning/5 px-3.5 py-3">
                <p className="text-xs font-semibold text-foreground">Checks that raised a flag</p>
                <ul className="mt-1.5 space-y-1 text-xs leading-relaxed text-muted-foreground">
                  {verification.suspicion_reasons?.map((reason, index) => (
                    <li key={index} className="flex gap-2">
                      <span className="mt-1.5 size-1 shrink-0 rounded-full bg-warning" aria-hidden="true" />
                      {reason}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </SectionCard>

          <SectionCard
            title="Automated screening"
            description="Every photo is checked before a human reviewer sees the complaint."
          >
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary" className="gap-1.5">
                <Sparkles className="size-3.5" aria-hidden="true" />
                {AI_STATUS_LABELS[report.ai_status] ?? report.ai_status}
              </Badge>
              {report.ai_model_version && (
                <span className="font-mono text-[11px] text-muted-foreground">{report.ai_model_version}</span>
              )}
            </div>

            {report.ai_detected_category ? (
              <dl className="mt-4 grid gap-4 sm:grid-cols-3">
                <KeyValue label="Detected damage">
                  <span className="inline-flex items-center gap-1.5">
                    <CategoryIcon category={report.ai_detected_category} />
                    {CATEGORY_LABELS[report.ai_detected_category]}
                  </span>
                </KeyValue>
                <KeyValue label="Detected severity">
                  <SeverityBadge severity={report.ai_severity ?? report.severity} />
                </KeyValue>
                <KeyValue label="Confidence">
                  {report.ai_confidence != null ? `${Math.round(report.ai_confidence * 100)}%` : '—'}
                </KeyValue>
              </dl>
            ) : (
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                Automated screening could not be completed on this complaint. A reviewer will inspect the
                photos manually.
              </p>
            )}

            {report.ai_detected_category && report.ai_detected_category !== report.category && (
              <p className="mt-4 flex items-start gap-2 rounded-lg bg-muted px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground">
                <Flag className="mt-0.5 size-3.5 shrink-0 text-warning" aria-hidden="true" />
                The reported category ({CATEGORY_LABELS[report.category]}) differs from what screening
                detected ({CATEGORY_LABELS[report.ai_detected_category]}). A reviewer makes the final call.
              </p>
            )}

            {verification && (
              <ul className="mt-4 grid gap-2 text-xs text-muted-foreground sm:grid-cols-2">
                <ScreeningCheck
                  ok={verification.road_scene_detected !== false}
                  label="Photo shows a road scene"
                  detail={
                    verification.road_scene_detected === null
                      ? 'Not assessed'
                      : verification.road_scene_detected
                        ? 'Confirmed'
                        : 'Could not confirm a road scene'
                  }
                />
                <ScreeningCheck
                  ok={!verification.duplicate_detected}
                  label="Matches existing evidence"
                  detail={verification.duplicate_detected ? 'Already submitted elsewhere' : 'No match found'}
                />
                <ScreeningCheck
                  ok={!verification.exact_duplicate}
                  label="Exact file reuse"
                  detail={verification.exact_duplicate ? 'Identical file already on record' : 'Fresh file'}
                />
                <ScreeningCheck
                  ok={verification.metadata_consistent !== false}
                  label="Capture metadata"
                  detail={
                    verification.metadata_consistent === null
                      ? 'Not assessed'
                      : verification.metadata_consistent
                        ? 'Consistent with the report'
                        : 'Inconsistent with the report'
                  }
                />
              </ul>
            )}
          </SectionCard>

          <SectionCard title="Timeline" description="Public updates from the authority appear here.">
            {updates.length === 0 ? (
              <p className="text-sm text-muted-foreground">No updates have been recorded yet.</p>
            ) : (
              <ol className="relative space-y-5 border-l border-border pl-5">
                {updates.map((update) => (
                  <li key={update.id} className="relative">
                    <span
                      className="absolute top-1 -left-[27px] flex size-3 items-center justify-center rounded-full border-2 border-card bg-brand"
                      aria-hidden="true"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-foreground">{update.title}</p>
                      <StatusBadge status={update.status} showDot={false} />
                      {!update.is_public && (
                        <Badge variant="outline" className="text-[10px]">
                          Internal
                        </Badge>
                      )}
                    </div>
                    {update.description && (
                      <p className="mt-1 text-sm leading-relaxed text-pretty text-muted-foreground">
                        {update.description}
                      </p>
                    )}
                    <p className="mt-1.5 flex items-center gap-1 text-[11px] text-muted-foreground">
                      <Clock3 className="size-3" aria-hidden="true" />
                      {formatDateTime(update.created_at)}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </SectionCard>
        </div>

        <aside className="space-y-5">
          <SectionCard title="Complaint details">
            <dl className="grid gap-4">
              <KeyValue label="Status">
                <StatusBadge status={report.status} />
              </KeyValue>
              <KeyValue label="Reported severity">
                <SeverityBadge severity={report.severity} />
              </KeyValue>
              <KeyValue label="Location">
                <span className="tabular">
                  {report.latitude.toFixed(6)}, {report.longitude.toFixed(6)}
                  {report.location_accuracy_m ? ` (±${report.location_accuracy_m} m)` : ''}
                </span>
              </KeyValue>
              {report.landmark && <KeyValue label="Landmark">{report.landmark}</KeyValue>}
              <KeyValue label="Road-owning authority">
                <span className="flex items-start gap-1.5">
                  <Building2 className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <span>
                    {report.authority?.name ?? 'Not identified yet'}
                    {report.department ? ` · ${report.department.name}` : ''}
                  </span>
                </span>
              </KeyValue>
              <KeyValue label="Road ownership">
                {OWNERSHIP_LABELS[report.ownership_status] ?? report.ownership_status}
              </KeyValue>
              {report.segment && (
                <KeyValue label="Road stretch">
                  {report.segment.name}
                  {report.segment.road_code ? ` (${report.segment.road_code})` : ''}
                </KeyValue>
              )}
              <KeyValue label="Visibility">
                {report.is_public ? 'Shown on the public map' : 'Private — visible only to you and reviewers'}
              </KeyValue>
              {resolutionHours !== null && (
                <KeyValue label="Time to resolution">{formatHours(resolutionHours)}</KeyValue>
              )}
            </dl>
          </SectionCard>

          {duplicate?.canonical && (
            <SectionCard title="Possible duplicate">
              <p className="flex items-start gap-2 text-sm leading-relaxed text-muted-foreground">
                <Copy className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
                <span>
                  An open complaint for the same spot already exists:{' '}
                  <span className="tabular font-mono font-semibold text-foreground">
                    {duplicate.canonical.complaint_id}
                  </span>
                  {duplicate.reason ? `. ${duplicate.reason}.` : '.'}
                </span>
              </p>
            </SectionCard>
          )}

          <SectionCard title="How this gets fixed">
            <ol className="space-y-3 text-sm">
              <Step
                icon={<ShieldCheck className="size-4" aria-hidden="true" />}
                title="Screening"
                body="Photos are checked for road scenes, duplicates and metadata consistency."
              />
              <Step
                icon={<Building2 className="size-4" aria-hidden="true" />}
                title="Routing"
                body="A reviewer confirms the complaint and assigns it to the authority that owns the road."
              />
              <Step
                icon={<Gavel className="size-4" aria-hidden="true" />}
                title="Repair & closure"
                body="You confirm the repair before the complaint is closed."
              />
            </ol>
          </SectionCard>
        </aside>
      </div>
    </div>
  )
}

function ScreeningCheck({ ok, label, detail }: { ok: boolean; label: string; detail: string }) {
  return (
    <li className="flex items-start gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2">
      <span
        className={`mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full ${
          ok ? 'bg-teal/15 text-teal' : 'bg-warning/15 text-warning'
        }`}
        aria-hidden="true"
      >
        {ok ? <CheckCircle2 className="size-3" /> : <ShieldAlert className="size-3" />}
      </span>
      <span>
        <span className="block text-xs font-medium text-foreground">{label}</span>
        <span className="block text-[11px] text-muted-foreground">{detail}</span>
      </span>
    </li>
  )
}

function Step({
  icon,
  title,
  body,
}: {
  icon: React.ReactNode
  title: string
  body: string
}) {
  return (
    <li className="flex gap-3">
      <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand">
        {icon}
      </span>
      <span>
        <span className="block text-sm font-semibold text-foreground">{title}</span>
        <span className="block text-xs leading-relaxed text-muted-foreground">{body}</span>
      </span>
    </li>
  )
}
