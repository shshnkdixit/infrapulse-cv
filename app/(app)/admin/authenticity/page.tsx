import type { Metadata } from 'next'
import Link from 'next/link'
import { ShieldAlert } from 'lucide-react'
import { EmptyState, PageHeader, SectionCard } from '@/components/layout-kit'
import { ClearSuspicionButton } from '@/components/admin/ops-controls'
import { requireStaff } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { CATEGORY_LABELS, formatDateTime, type Category } from '@/lib/domain'
import type { ServiceImageSignals } from '@/lib/ai/service'

export const metadata: Metadata = {
  title: 'Authenticity review queue',
  description: 'Suspicious submissions flagged by the multi-signal anti-fake verification engine.',
}

type ReportRow = {
  id: string
  complaint_id: string
  category: Category
  severity: string
  status: string
  review_status: string
  suspicious_reason: string | null
  ai_confidence: number | null
  reported_at: string
  is_suspicious: boolean
}

type VerificationRow = {
  report_id: string | null
  suspicion_score: number | null
  perceptual_distance: number | null
  metadata_signals: ServiceImageSignals | null
  gps_distance_m: number | null
  sensor_corroboration_count: number | null
  suspicion_reasons: string[] | null
  provider: string | null
  model_version: string | null
  status: string
}

export default async function AuthenticityQueuePage() {
  await requireStaff('/admin/authenticity')
  const admin = createAdminClient()

  const { data: reportsData } = await admin
    .from('road_reports')
    .select('id, complaint_id, category, severity, status, review_status, suspicious_reason, ai_confidence, reported_at, is_suspicious')
    .eq('review_status', 'needs_review')
    .order('reported_at', { ascending: false })
    .limit(40)

  const reports = (reportsData ?? []) as ReportRow[]
  const ids = reports.map((report) => report.id)

  let verifications: VerificationRow[] = []
  if (ids.length > 0) {
    const { data } = await admin
      .from('image_verification_results')
      .select(
        'report_id, suspicion_score, perceptual_distance, metadata_signals, gps_distance_m, sensor_corroboration_count, suspicion_reasons, provider, model_version, status',
      )
      .in('report_id', ids)
    verifications = (data ?? []) as unknown as VerificationRow[]
  }

  const byReport = new Map<string, VerificationRow[]>()
  for (const row of verifications) {
    if (!row.report_id) continue
    const list = byReport.get(row.report_id) ?? []
    list.push(row)
    byReport.set(row.report_id, list)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Anti-fake verification"
        title="Authenticity review queue"
        description="Complaints flagged by the multi-signal verification engine (duplicates, perceptual reuse, metadata consistency, GPS, timestamp, AI damage check, sensor and community corroboration). Signals are advisory: nothing here is auto-rejected on an AI-generated-image flag alone, and uncertain cases wait for a human."
      />

      {reports.length === 0 ? (
        <EmptyState
          icon={ShieldAlert}
          title="No suspicious submissions waiting"
          description="When a complaint crosses the risk threshold it lands here with its explainable signals for review."
        />
      ) : (
        <div className="space-y-4">
          {reports.map((report) => {
            const checks = byReport.get(report.id) ?? []
            const scores = checks.map((check) => check.suspicion_score).filter((value): value is number => typeof value === 'number')
            const worstScore = scores.length > 0 ? Math.max(...scores) : null
            const metadata = checks.find((check) => check.metadata_signals)?.metadata_signals ?? null
            const perceptual = checks.find((check) => check.perceptual_distance !== null)?.perceptual_distance ?? null
            const gps = checks.find((check) => check.gps_distance_m !== null)?.gps_distance_m ?? null
            const sensor = Math.max(0, ...checks.map((check) => check.sensor_corroboration_count ?? 0))
            const reasons = Array.from(new Set(checks.flatMap((check) => check.suspicion_reasons ?? [])))

            return (
              <SectionCard
                key={report.id}
                title={`${report.complaint_id} · ${CATEGORY_LABELS[report.category]}`}
                description={`Reported ${formatDateTime(report.reported_at)} · ${report.severity} severity`}
                actions={
                  <div className="flex flex-wrap items-center gap-2">
                    <ClearSuspicionButton reportId={report.id} />
                    <Link href={`/admin/complaints/${report.id}`} className="text-xs font-semibold text-brand hover:underline">
                      Open complaint
                    </Link>
                  </div>
                }
              >
                <dl className="grid gap-3 text-sm sm:grid-cols-3 lg:grid-cols-6">
                  <div>
                    <dt className="text-[11px] text-muted-foreground uppercase">Risk score</dt>
                    <dd className="tabular mt-0.5 font-semibold text-foreground">{worstScore !== null ? `${Math.round(worstScore)}/100` : '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-muted-foreground uppercase">Damage confidence</dt>
                    <dd className="tabular mt-0.5 font-semibold text-foreground">
                      {report.ai_confidence !== null ? `${Math.round(report.ai_confidence * 100)}%` : 'Not run'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-muted-foreground uppercase">Duplicate risk</dt>
                    <dd className="mt-0.5 font-semibold text-foreground">
                      {perceptual !== null ? `${perceptual}/64 hash distance` : '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-muted-foreground uppercase">GPS consistency</dt>
                    <dd className="mt-0.5 font-semibold text-foreground">{gps !== null ? `${Math.round(gps)} m off` : 'Not provided'}</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-muted-foreground uppercase">Sensor corroboration</dt>
                    <dd className="tabular mt-0.5 font-semibold text-foreground">{sensor} event{sensor === 1 ? '' : 's'}</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-muted-foreground uppercase">Metadata</dt>
                    <dd className="mt-0.5 font-semibold text-foreground">
                      {metadata
                        ? metadata.software_flags.length > 0
                          ? `Tagged: ${metadata.exif_software ?? metadata.software_flags[0]}`
                          : metadata.exif_present
                            ? 'Camera EXIF present'
                            : 'No EXIF'
                        : '—'}
                    </dd>
                  </div>
                </dl>

                {reasons.length > 0 && (
                  <ul className="mt-4 space-y-1.5 text-sm text-muted-foreground">
                    {reasons.map((reason) => (
                      <li key={reason} className="flex gap-2">
                        <span className="mt-2 size-1.5 shrink-0 rounded-full bg-warning" aria-hidden="true" />
                        {reason}
                      </li>
                    ))}
                  </ul>
                )}
              </SectionCard>
            )
          })}
        </div>
      )}
    </div>
  )
}
