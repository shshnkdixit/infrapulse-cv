import type { Metadata } from 'next'
import Link from 'next/link'
import { ChevronRight, Inbox, Search, ShieldAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { CategoryIcon } from '@/components/category-icon'
import { EmptyState, PageHeader } from '@/components/layout-kit'
import { SeverityBadge, StatusBadge } from '@/components/status-badge'
import { requireStaff } from '@/lib/auth'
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
  title: 'Complaint queue',
  description: 'Review, assign and track road damage complaints.',
}

const VIEWS = [
  { key: 'review', label: 'Needs review', statuses: ['submitted', 'ai_verification', 'pending_review'] },
  {
    key: 'active',
    label: 'In the pipeline',
    statuses: ['verified', 'authority_assigned', 'in_progress', 'repair_completed', 'on_hold', 'escalated', 'reopened'],
  },
  { key: 'confirmation', label: 'Awaiting confirmation', statuses: ['awaiting_confirmation'] },
  { key: 'resolved', label: 'Resolved', statuses: ['resolved'] },
  { key: 'closed', label: 'Rejected / duplicate', statuses: ['rejected', 'duplicate'] },
  { key: 'all', label: 'All', statuses: [] as ReportStatus[] },
] as const

type ViewKey = (typeof VIEWS)[number]['key']

type Row = {
  id: string
  complaint_id: string
  category: Category
  severity: Severity
  status: ReportStatus
  address: string | null
  landmark: string | null
  reported_at: string
  is_suspicious: boolean
  authority: { name: string; code: string | null } | null
}

const PAGE_SIZE = 40

export default async function AdminComplaintsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; q?: string; page?: string }>
}) {
  await requireStaff('/admin/complaints')
  const params = await searchParams
  const view: ViewKey = VIEWS.some((item) => item.key === params.view) ? (params.view as ViewKey) : 'review'
  const search = (params.q ?? '').trim().replace(/[^a-zA-Z0-9\s-]/g, '').slice(0, 60)
  const requestedPage = Number(params.page)
  const page = Number.isFinite(requestedPage) && requestedPage >= 1 ? Math.floor(requestedPage) : 1

  const admin = createAdminClient()
  const activeView = VIEWS.find((item) => item.key === view) ?? VIEWS[0]

  let query = admin
    .from('road_reports')
    .select(
      'id, complaint_id, category, severity, status, address, landmark, reported_at, is_suspicious, authority:authorities(name, code)',
      { count: 'exact' },
    )
    .order('reported_at', { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1)

  if (activeView.statuses.length > 0) {
    query = query.in('status', activeView.statuses)
  }

  if (search) {
    query = query.or(`complaint_id.ilike.%${search}%,address.ilike.%${search}%`)
  }

  const [reportsResult, ...countResults] = await Promise.all([
    query,
    ...VIEWS.filter((item) => item.key !== 'all').map((item) =>
      admin
        .from('road_reports')
        .select('id', { count: 'exact', head: true })
        .in('status', item.statuses),
    ),
  ])

  const reports = (reportsResult.data ?? []) as unknown as Row[]
  const matching = reportsResult.count ?? reports.length
  const totalPages = Math.max(1, Math.ceil(matching / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const counts = new Map<string, number>()
  VIEWS.filter((item) => item.key !== 'all').forEach((item, index) => {
    counts.set(item.key, countResults[index]?.count ?? 0)
  })

  const buildHref = (nextView: ViewKey, nextPage = 1) => {
    const query = new URLSearchParams()
    if (nextView !== 'review') query.set('view', nextView)
    if (search) query.set('q', search)
    if (nextPage > 1) query.set('page', String(nextPage))
    const qs = query.toString()
    return qs ? `/admin/complaints?${qs}` : '/admin/complaints'
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Complaint queue"
        description="Every road damage complaint in Kanpur, grouped by where it sits in the repair lifecycle."
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <nav aria-label="Queue views" className="flex flex-wrap gap-2">
          {VIEWS.map((item) => {
            const active = item.key === view
            const count = counts.get(item.key)
            return (
              <Link
                key={item.key}
                href={buildHref(item.key)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors',
                  active
                    ? 'border-ink bg-ink text-white'
                    : 'border-border bg-card text-muted-foreground hover:border-ink/30 hover:text-foreground',
                )}
              >
                {item.label}
                {count !== undefined && (
                  <span
                    className={cn(
                      'tabular text-[11px] font-bold',
                      active ? 'text-white/80' : 'text-muted-foreground/80',
                    )}
                  >
                    {count}
                  </span>
                )}
              </Link>
            )
          })}
        </nav>

        <form action="/admin/complaints" method="get" role="search" className="flex items-center gap-2">
          {view !== 'review' && <input type="hidden" name="view" value={view} />}
          <label htmlFor="queue-search" className="sr-only">
            Search by complaint ID or address
          </label>
          <div className="relative flex-1 lg:w-72">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              id="queue-search"
              name="q"
              type="search"
              defaultValue={search}
              placeholder="Complaint ID or address"
              className="h-9 w-full rounded-lg border border-border bg-card pr-3 pl-9 text-sm text-foreground placeholder:text-muted-foreground focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/25 focus-visible:outline-none"
            />
          </div>
          <Button type="submit" variant="outline" className="h-9 rounded-lg px-3 text-xs font-semibold">
            Search
          </Button>
        </form>
      </div>

      {reports.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title={search ? `No complaints match "${search}"` : 'Nothing in this view'}
          description={
            search
              ? 'Check the complaint ID, or clear the search to see the full queue.'
              : 'Complaints appear here as soon as they are submitted and screened.'
          }
          action={
            search ? (
              <Button asChild variant="outline" className="h-10 rounded-lg px-4 text-sm font-semibold">
                <Link href={buildHref(view)}>Clear search</Link>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <ul className="space-y-2.5">
          {reports.map((report) => (
            <li key={report.id}>
              <Link
                href={`/admin/complaints/${report.id}`}
                className="group flex items-center gap-4 rounded-xl border border-border bg-card p-4 shadow-[0_1px_2px_rgba(16,27,45,0.04)] transition-colors hover:border-brand/50"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                  <CategoryIcon category={report.category} className="size-5" />
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="tabular font-mono text-[11px] font-semibold text-muted-foreground">
                      {report.complaint_id}
                    </span>
                    <StatusBadge status={report.status} />
                    <SeverityBadge severity={report.severity} />
                    {report.is_suspicious && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-warning/10 px-2 py-0.5 text-[11px] font-semibold text-warning ring-1 ring-warning/25 ring-inset">
                        <ShieldAlert className="size-3" aria-hidden="true" />
                        Flagged
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 truncate text-sm font-semibold text-foreground">
                    {CATEGORY_LABELS[report.category]}
                    <span className="font-normal text-muted-foreground">
                      {' · '}
                      {report.address || report.landmark || 'Location recorded'}
                    </span>
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {report.authority?.name ?? 'No authority assigned'}
                    {' · '}
                    {timeAgo(report.reported_at)}
                    {' · '}
                    {formatDateTime(report.reported_at)}
                  </p>
                </div>

                <ChevronRight
                  className="size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-brand"
                  aria-hidden="true"
                />
              </Link>
            </li>
          ))}
        </ul>
      )}

      {matching > PAGE_SIZE && (
        <nav aria-label="Complaint queue pages" className="flex items-center justify-between gap-3 text-sm">
          {safePage > 1 ? (
            <Link href={buildHref(view, safePage - 1)} className="font-semibold text-brand hover:underline">
              ← Newer
            </Link>
          ) : (
            <span />
          )}
          <span className="text-xs text-muted-foreground">
            Page {safePage} of {totalPages} · {matching} complaint{matching === 1 ? '' : 's'}
          </span>
          {safePage < totalPages ? (
            <Link href={buildHref(view, safePage + 1)} className="font-semibold text-brand hover:underline">
              Older →
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  )
}
