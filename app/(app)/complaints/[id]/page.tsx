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
import { getDictionary } from '@/lib/i18n-server'
import { categoryLabel, statusLabel } from '@/lib/i18n'
import {
  formatBytes,
  formatDateTime,
  formatHours,
  isStaffRole,
  timeAgo,
  type Category,
  type ReportStatus,
  type Severity,
} from '@/lib/domain'
import { cn } from '@/lib/utils'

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

const LIFECYCLE_INDEX: Partial<Record<ReportStatus, number>> = {
  submitted: 1,
  ai_verification: 1,
  pending_review: 1,
  verified: 2,
  authority_assigned: 3,
  in_progress: 4,
  repair_completed: 4,
  awaiting_confirmation: 5,
  resolved: 6,
  reopened: 2,
  escalated: 4,
  on_hold: 3,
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
  const [{ id }, query, session, { locale, dict }] = await Promise.all([
    params,
    searchParams,
    getSession(),
    getDictionary(),
  ])
  if (!session) redirect(`/login?next=${encodeURIComponent(`/complaints/${id}`)}`)

  const copy = dict.app.complaintDetail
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

  const lifecycleSteps = [
    copy.lifecycleDetect,
    copy.lifecycleVerify,
    copy.lifecycleReport,
    copy.lifecycleAssign,
    copy.lifecycleRepair,
    copy.lifecycleConfirm,
  ]
  const lifecycleIndex = LIFECYCLE_INDEX[report.status]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/complaints"
          className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
          {copy.backAll}
        </Link>
        {isStaff && (
          <Link
            href={`/admin/complaints/${report.id}`}
            className="text-sm font-medium text-brand hover:underline"
          >
            {copy.openReview}
          </Link>
        )}
      </div>

      {query.new === '1' && (
        <div className="flex items-start gap-3 rounded-xl border border-teal/30 bg-teal/5 px-4 py-3.5">
          <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-teal" aria-hidden="true" />
          <div className="text-sm leading-relaxed text-foreground">
            <p className="font-semibold">{copy.submittedTitle.replace('{id}', report.complaint_id)}</p>
            <p className="text-muted-foreground">
              {copy.submittedBody.replace(
                '{authority}',
                report.authority?.code ?? report.authority?.name ?? copy.authorityFallback,
              )}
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
              {categoryLabel(locale, report.category)}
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
            <p>{copy.reportedAt.replace('{date}', formatDateTime(report.reported_at))}</p>
            <p className="mt-0.5">{timeAgo(report.reported_at)}</p>
          </div>
        </div>
        <p className="mt-4 max-w-3xl text-sm leading-relaxed text-pretty text-foreground/90">
          {report.description}
        </p>

        <div className="mt-5 border-t border-border pt-4">
          {lifecycleIndex !== undefined ? (
            <ol className="grid grid-cols-6 gap-1.5" aria-label={copy.lifecycleTitle}>
              {lifecycleSteps.map((step, index) => {
                const done = index < lifecycleIndex
                const current = index === lifecycleIndex
                return (
                  <li key={step} className="flex flex-col gap-1.5" aria-current={current ? 'step' : undefined}>
                    <span
                      className={cn(
                        'h-1.5 rounded-full',
                        done ? 'bg-teal' : current ? 'bg-brand' : 'bg-muted',
                      )}
                      aria-hidden="true"
                    />
                    <span
                      className={cn(
                        'truncate text-[11px]',
                        current ? 'font-semibold text-foreground' : 'text-muted-foreground',
                      )}
                    >
                      {step}
                    </span>
                  </li>
                )
              })}
            </ol>
          ) : (
            <p className="text-xs font-medium text-muted-foreground">
              {copy.lifecycleClosed.replace('{status}', statusLabel(locale, report.status))}
            </p>
          )}
        </div>
      </header>

      {isOwner && canConfirm && (
        <SectionCard title={copy.confirmTitle} description={copy.confirmDesc}>
          <ResolutionConfirm reportId={report.id} t={copy} />
        </SectionCard>
      )}

      {report.is_suspicious && isPrivileged && (
        <div className="flex items-start gap-3 rounded-xl border border-warning/30 bg-warning/5 px-4 py-3.5 text-sm">
          <ShieldAlert className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden="true" />
          <div>
            <p className="font-semibold text-foreground">{copy.suspiciousTitle}</p>
            <p className="mt-0.5 leading-relaxed text-muted-foreground">
              {report.suspicious_reason ?? copy.suspiciousFallback}
            </p>
          </div>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-5">
          <SectionCard
            title={copy.evidenceTitle}
            description={(evidence.length === 1 ? copy.evidenceDescOne : copy.evidenceDescOther).replace(
              '{count}',
              String(evidence.length),
            )}
          >
            {evidence.length === 0 ? (
              <p className="text-sm text-muted-foreground">{copy.noPhotos}</p>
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
                            alt={copy.evidenceAlt
                              .replace('{index}', String(index + 1))
                              .replace('{name}', item.file_name ?? copy.roadDamagePhoto)}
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
                          {item.source === 'camera' ? dict.app.reportForm.badgeCamera : dict.app.reportForm.badgeGallery}
                        </span>
                        {result?.exact_duplicate && (
                          <span className="absolute top-2 right-2 rounded-full bg-critical px-2 py-0.5 text-[10px] font-semibold text-white uppercase">
                            {copy.duplicateBadge}
                          </span>
                        )}
                      </div>
                      <div className="space-y-1 px-3 py-2.5 text-xs text-muted-foreground">
                        <p className="tabular">
                          {item.captured_at
                            ? copy.captured.replace('{date}', formatDateTime(item.captured_at))
                            : copy.captureMissing}
                        </p>
                        <p className="flex flex-wrap gap-x-2">
                          <span>{formatBytes(item.file_size_bytes)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{item.mime_type.replace('image/', '').toUpperCase()}</span>
                          {result?.suspicion_score != null && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>
                                {copy.authenticityScore.replace(
                                  '{score}',
                                  String(100 - Math.round(result.suspicion_score)),
                                )}
                              </span>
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
                <p className="text-xs font-semibold text-foreground">{copy.flaggedTitle}</p>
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

          <SectionCard title={copy.screeningTitle} description={copy.screeningDesc}>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary" className="gap-1.5">
                <Sparkles className="size-3.5" aria-hidden="true" />
                {dict.app.shared.aiStatus[report.ai_status as keyof typeof dict.app.shared.aiStatus] ??
                  report.ai_status}
              </Badge>
              {report.ai_model_version && (
                <span className="font-mono text-[11px] text-muted-foreground">{report.ai_model_version}</span>
              )}
            </div>

            {report.ai_detected_category ? (
              <dl className="mt-4 grid gap-4 sm:grid-cols-3">
                <KeyValue label={copy.detectedDamage}>
                  <span className="inline-flex items-center gap-1.5">
                    <CategoryIcon category={report.ai_detected_category} />
                    {categoryLabel(locale, report.ai_detected_category)}
                  </span>
                </KeyValue>
                <KeyValue label={copy.detectedSeverity}>
                  <SeverityBadge severity={report.ai_severity ?? report.severity} />
                </KeyValue>
                <KeyValue label={copy.confidence}>
                  {report.ai_confidence != null ? `${Math.round(report.ai_confidence * 100)}%` : '—'}
                </KeyValue>
              </dl>
            ) : (
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{copy.screeningFailed}</p>
            )}

            {report.ai_detected_category && report.ai_detected_category !== report.category && (
              <p className="mt-4 flex items-start gap-2 rounded-lg bg-muted px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground">
                <Flag className="mt-0.5 size-3.5 shrink-0 text-warning" aria-hidden="true" />
                {copy.categoryDiff
                  .replace('{reported}', categoryLabel(locale, report.category))
                  .replace('{detected}', categoryLabel(locale, report.ai_detected_category))}
              </p>
            )}

            {verification && (
              <ul className="mt-4 grid gap-2 text-xs text-muted-foreground sm:grid-cols-2">
                <ScreeningCheck
                  ok={verification.road_scene_detected !== false}
                  label={copy.roadScene}
                  detail={
                    verification.road_scene_detected === null
                      ? copy.notAssessed
                      : verification.road_scene_detected
                        ? copy.confirmed
                        : copy.roadSceneFailed
                  }
                />
                <ScreeningCheck
                  ok={!verification.duplicate_detected}
                  label={copy.matchesExisting}
                  detail={verification.duplicate_detected ? copy.alreadySubmitted : copy.noMatch}
                />
                <ScreeningCheck
                  ok={!verification.exact_duplicate}
                  label={copy.exactReuse}
                  detail={verification.exact_duplicate ? copy.identicalFile : copy.freshFile}
                />
                <ScreeningCheck
                  ok={verification.metadata_consistent !== false}
                  label={copy.captureMetadata}
                  detail={
                    verification.metadata_consistent === null
                      ? copy.notAssessed
                      : verification.metadata_consistent
                        ? copy.metadataConsistent
                        : copy.metadataInconsistent
                  }
                />
              </ul>
            )}
          </SectionCard>

          <SectionCard title={copy.timelineTitle} description={copy.timelineDesc}>
            {updates.length === 0 ? (
              <p className="text-sm text-muted-foreground">{copy.noUpdates}</p>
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
                          {copy.internal}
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
          <SectionCard title={copy.detailsTitle}>
            <dl className="grid gap-4">
              <KeyValue label={copy.status}>
                <StatusBadge status={report.status} />
              </KeyValue>
              <KeyValue label={copy.reportedSeverity}>
                <SeverityBadge severity={report.severity} />
              </KeyValue>
              <KeyValue label={copy.location}>
                <span className="tabular">
                  {report.latitude.toFixed(6)}, {report.longitude.toFixed(6)}
                  {report.location_accuracy_m ? ` (±${report.location_accuracy_m} m)` : ''}
                </span>
              </KeyValue>
              {report.landmark && <KeyValue label={copy.landmark}>{report.landmark}</KeyValue>}
              <KeyValue label={copy.authority}>
                <span className="flex items-start gap-1.5">
                  <Building2 className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <span>
                    {report.authority?.name ?? copy.notIdentified}
                    {report.department ? ` · ${report.department.name}` : ''}
                  </span>
                </span>
              </KeyValue>
              <KeyValue label={copy.ownership}>
                {dict.app.shared.ownership[report.ownership_status as keyof typeof dict.app.shared.ownership] ??
                  report.ownership_status}
              </KeyValue>
              {report.segment && (
                <KeyValue label={copy.roadStretch}>
                  {report.segment.name}
                  {report.segment.road_code ? ` (${report.segment.road_code})` : ''}
                </KeyValue>
              )}
              <KeyValue label={copy.visibility}>
                {report.is_public ? copy.visibilityPublic : copy.visibilityPrivate}
              </KeyValue>
              {resolutionHours !== null && (
                <KeyValue label={copy.resolutionTime}>{formatHours(resolutionHours)}</KeyValue>
              )}
            </dl>
          </SectionCard>

          {duplicate?.canonical && (
            <SectionCard title={copy.duplicateTitle}>
              <p className="flex items-start gap-2 text-sm leading-relaxed text-muted-foreground">
                <Copy className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
                <span>
                  {copy.duplicateBody.replace('{id}', duplicate.canonical.complaint_id)}
                  {duplicate.reason ? `. ${duplicate.reason}.` : '.'}
                </span>
              </p>
            </SectionCard>
          )}

          <SectionCard title={copy.howTitle}>
            <ol className="space-y-3 text-sm">
              <Step
                icon={<ShieldCheck className="size-4" aria-hidden="true" />}
                title={copy.stepScreeningTitle}
                body={copy.stepScreeningBody}
              />
              <Step
                icon={<Building2 className="size-4" aria-hidden="true" />}
                title={copy.stepRoutingTitle}
                body={copy.stepRoutingBody}
              />
              <Step
                icon={<Gavel className="size-4" aria-hidden="true" />}
                title={copy.stepRepairTitle}
                body={copy.stepRepairBody}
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
