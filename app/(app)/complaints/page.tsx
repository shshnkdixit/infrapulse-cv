import type { Metadata } from 'next'
import Link from 'next/link'
import { ChevronRight, FileImage, PlusCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { SeverityBadge, StatusBadge } from '@/components/status-badge'
import { CategoryIcon } from '@/components/category-icon'
import { EmptyState } from '@/components/layout-kit'
import { requireUser } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { getDictionary } from '@/lib/i18n-server'
import { categoryLabel } from '@/lib/i18n'
import {
  formatDateTime,
  timeAgo,
  type Category,
  type ReportStatus,
  type Severity,
} from '@/lib/domain'
import { cn } from '@/lib/utils'

export const metadata: Metadata = {
  title: 'My complaints',
  description: 'Track the road damage complaints you have submitted in Kanpur.',
  robots: { index: false, follow: false },
}

const FILTER_KEYS = ['all', 'open', 'confirm', 'resolved', 'closed'] as const
type FilterKey = (typeof FILTER_KEYS)[number]

type Row = {
  id: string
  complaint_id: string
  category: Category
  severity: Severity
  status: ReportStatus
  address: string | null
  landmark: string | null
  reported_at: string
  authority: { name: string; code: string | null } | null
}

const FILTER_STATUSES: Record<Exclude<FilterKey, 'all'>, ReportStatus[]> = {
  open: [
    'submitted',
    'ai_verification',
    'pending_review',
    'verified',
    'authority_assigned',
    'in_progress',
    'repair_completed',
    'reopened',
    'on_hold',
    'escalated',
  ],
  confirm: ['awaiting_confirmation'],
  resolved: ['resolved'],
  closed: ['rejected', 'duplicate'],
}

export default async function ComplaintsPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>
}) {
  const session = await requireUser('/complaints')
  const { filter: rawFilter } = await searchParams
  const { locale, dict } = await getDictionary()
  const copy = dict.app.complaints
  const filter: FilterKey = FILTER_KEYS.includes(rawFilter as FilterKey)
    ? (rawFilter as FilterKey)
    : 'all'

  const filterLabels: Record<FilterKey, string> = {
    all: copy.filterAll,
    open: copy.filterOpen,
    confirm: copy.filterConfirm,
    resolved: copy.filterResolved,
    closed: copy.filterClosed,
  }

  const admin = createAdminClient()

  let query = admin
    .from('road_reports')
    .select(
      'id, complaint_id, category, severity, status, address, landmark, reported_at, authority:authorities(name, code)',
    )
    .eq('reporter_id', session.id)
    .order('reported_at', { ascending: false })
    .limit(60)

  if (filter !== 'all') {
    query = query.in('status', FILTER_STATUSES[filter])
  }

  const [{ data: reportRows }, { count: awaitingCount }] = await Promise.all([
    query,
    admin
      .from('road_reports')
      .select('id', { count: 'exact', head: true })
      .eq('reporter_id', session.id)
      .eq('status', 'awaiting_confirmation'),
  ])
  const reports = (reportRows ?? []) as unknown as Row[]

  const thumbnailByReport = new Map<string, string>()
  if (reports.length > 0) {
    const { data: evidenceRows } = await admin
      .from('damage_evidence')
      .select('report_id, storage_path')
      .in(
        'report_id',
        reports.map((report) => report.id),
      )
      .order('created_at', { ascending: true })

    const firstByReport = new Map<string, string>()
    for (const row of (evidenceRows ?? []) as { report_id: string; storage_path: string }[]) {
      if (!firstByReport.has(row.report_id)) firstByReport.set(row.report_id, row.storage_path)
    }

    if (firstByReport.size > 0) {
      const { data: signed } = await admin.storage
        .from('report-evidence')
        .createSignedUrls(Array.from(firstByReport.values()), 60 * 60 * 6)
      const urlByPath = new Map(
        (signed ?? [])
          .filter((item) => item.signedUrl)
          .map((item) => [item.path ?? '', item.signedUrl as string]),
      )
      firstByReport.forEach((path, reportId) => {
        const url = urlByPath.get(path)
        if (url) thumbnailByReport.set(reportId, url)
      })
    }
  }

  const counts = {
    needsAction: awaitingCount ?? 0,
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-semibold text-ink sm:text-3xl">{copy.title}</h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">{copy.lead}</p>
        </div>
        <Button asChild className="h-10 rounded-lg px-4 text-sm font-semibold">
          <Link href="/report">
            <PlusCircle className="size-4" aria-hidden="true" />
            {copy.newComplaint}
          </Link>
        </Button>
      </header>

      <nav aria-label={copy.filtersAria} className="flex flex-wrap gap-2">
        {FILTER_KEYS.map((key) => {
          const active = key === filter
          return (
            <Link
              key={key}
              href={key === 'all' ? '/complaints' : `/complaints?filter=${key}`}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors',
                active
                  ? 'border-ink bg-ink text-white'
                  : 'border-border bg-card text-muted-foreground hover:border-ink/30 hover:text-foreground',
              )}
            >
              {filterLabels[key]}
              {key === 'confirm' && counts.needsAction > 0 && (
                <span className="tabular inline-flex min-w-4 items-center justify-center rounded-full bg-warning px-1 text-[10px] font-bold text-white">
                  {counts.needsAction}
                </span>
              )}
            </Link>
          )
        })}
      </nav>

      {reports.length === 0 ? (
        <EmptyState
          icon={FileImage}
          title={filter === 'all' ? copy.emptyAllTitle : copy.emptyOtherTitle}
          description={filter === 'all' ? copy.emptyAllDesc : copy.emptyOtherDesc}
          action={
            <Button asChild className="h-10 rounded-lg px-4 text-sm font-semibold">
              <Link href="/report">{copy.reportDamage}</Link>
            </Button>
          }
        />
      ) : (
        <ul className="space-y-3">
          {reports.map((report) => {
            const thumbnail = thumbnailByReport.get(report.id)
            return (
              <li key={report.id}>
                <Link
                  href={`/complaints/${report.id}`}
                  className="group flex gap-4 rounded-xl border border-border bg-card p-3 shadow-[0_1px_2px_rgba(16,27,45,0.04)] transition-colors hover:border-brand/50 sm:p-4"
                >
                  <div className="size-20 shrink-0 overflow-hidden rounded-lg bg-muted sm:size-24">
                    {thumbnail ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={thumbnail}
                        alt=""
                        className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex size-full items-center justify-center text-muted-foreground">
                        <CategoryIcon category={report.category} className="size-6" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="tabular font-mono text-[11px] font-semibold text-muted-foreground">
                        {report.complaint_id}
                      </span>
                      <StatusBadge status={report.status} />
                      <SeverityBadge severity={report.severity} />
                    </div>
                    <p className="mt-1.5 truncate text-sm font-semibold text-foreground">
                      {categoryLabel(locale, report.category)}
                      <span className="font-normal text-muted-foreground">
                        {' · '}
                        {report.address || report.landmark || copy.locationRecorded}
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {report.authority?.code ?? report.authority?.name ?? copy.authorityPending}
                      {' · '}
                      {timeAgo(report.reported_at)}
                      {' · '}
                      {formatDateTime(report.reported_at)}
                    </p>
                  </div>

                  <ChevronRight
                    className="mt-1 size-5 shrink-0 self-center text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-brand"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
