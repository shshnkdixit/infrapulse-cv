import type { Metadata } from 'next'
import Link from 'next/link'
import { ChevronRight, FileImage, PlusCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { SeverityBadge, StatusBadge } from '@/components/status-badge'
import { CategoryIcon } from '@/components/category-icon'
import { EmptyState } from '@/components/layout-kit'
import { requireUser } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import {
  CATEGORY_LABELS,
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
}

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'open', label: 'In progress' },
  { key: 'confirm', label: 'Needs your confirmation' },
  { key: 'resolved', label: 'Resolved' },
  { key: 'closed', label: 'Rejected or duplicate' },
] as const

type FilterKey = (typeof FILTERS)[number]['key']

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
  const filter: FilterKey = FILTERS.some((item) => item.key === rawFilter)
    ? (rawFilter as FilterKey)
    : 'all'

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
          <h1 className="font-heading text-2xl font-semibold text-ink sm:text-3xl">My complaints</h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
            Every road damage report you filed, with its screening result, current authority and repair
            status.
          </p>
        </div>
        <Button asChild className="h-10 rounded-lg px-4 text-sm font-semibold">
          <Link href="/report">
            <PlusCircle className="size-4" aria-hidden="true" />
            New complaint
          </Link>
        </Button>
      </header>

      <nav aria-label="Filter complaints" className="flex flex-wrap gap-2">
        {FILTERS.map((item) => {
          const active = item.key === filter
          return (
            <Link
              key={item.key}
              href={item.key === 'all' ? '/complaints' : `/complaints?filter=${item.key}`}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors',
                active
                  ? 'border-ink bg-ink text-white'
                  : 'border-border bg-card text-muted-foreground hover:border-ink/30 hover:text-foreground',
              )}
            >
              {item.label}
              {item.key === 'confirm' && counts.needsAction > 0 && (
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
          title={filter === 'all' ? 'You have not filed a complaint yet' : 'Nothing in this view'}
          description={
            filter === 'all'
              ? 'Spotted a pothole, broken surface or damaged manhole? A geo-tagged photo is all it takes to start the repair clock.'
              : 'Try a different filter to see your other complaints.'
          }
          action={
            <Button asChild className="h-10 rounded-lg px-4 text-sm font-semibold">
              <Link href="/report">Report road damage</Link>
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
                      {CATEGORY_LABELS[report.category]}
                      <span className="font-normal text-muted-foreground">
                        {' · '}
                        {report.address || report.landmark || 'Location recorded'}
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {report.authority?.code ?? report.authority?.name ?? 'Authority not assigned yet'}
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
