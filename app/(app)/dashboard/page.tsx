import type { Metadata } from 'next'
import Link from 'next/link'
import { Bell, CheckCircle2, ChevronRight, ClipboardList, Clock3, PlusCircle, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { StatCard } from '@/components/layout-kit'
import { StatusBadge } from '@/components/status-badge'
import { CategoryIcon } from '@/components/category-icon'
import { requireUser } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import {
  CATEGORY_LABELS,
  formatDateTime,
  isStaffRole,
  timeAgo,
  type Category,
  type ReportStatus,
} from '@/lib/domain'

export const metadata: Metadata = {
  title: 'Overview',
  description: 'Your road complaint overview for Kanpur.',
}

type RecentRow = {
  id: string
  complaint_id: string
  category: Category
  status: ReportStatus
  address: string | null
  reported_at: string
}

type NotificationRow = {
  id: string
  title: string
  body: string | null
  report_id: string | null
  read_at: string | null
  created_at: string
}

const IN_PROGRESS: ReportStatus[] = [
  'submitted',
  'ai_verification',
  'pending_review',
  'verified',
  'authority_assigned',
  'in_progress',
  'repair_completed',
  'awaiting_confirmation',
  'reopened',
  'on_hold',
  'escalated',
]

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const session = await requireUser('/dashboard')
  const { error } = await searchParams
  const admin = createAdminClient()
  const isStaff = isStaffRole(session.profile.role)

  const [{ data: reports }, { data: notificationRows }] = await Promise.all([
    admin
      .from('road_reports')
      .select('id, complaint_id, category, status, address, reported_at')
      .eq('reporter_id', session.id)
      .order('reported_at', { ascending: false })
      .limit(50),
    admin
      .from('notifications')
      .select('id, title, body, report_id, read_at, created_at')
      .eq('user_id', session.id)
      .order('created_at', { ascending: false })
      .limit(6),
  ])

  const all = (reports ?? []) as RecentRow[]
  const notifications = (notificationRows ?? []) as NotificationRow[]

  const open = all.filter((report) => IN_PROGRESS.includes(report.status))
  const resolved = all.filter((report) => report.status === 'resolved')
  const awaiting = all.filter((report) => report.status === 'awaiting_confirmation')

  const firstName = session.profile.full_name?.split(' ')[0] ?? 'there'

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.18em] text-brand uppercase">Citizen dashboard</p>
          <h1 className="mt-1.5 font-heading text-2xl font-semibold text-ink sm:text-3xl">
            Hello, {firstName}
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
            {all.length === 0
              ? 'Your complaint history will appear here once you report road damage.'
              : open.length > 0
                ? `${open.length} ${open.length === 1 ? 'complaint is' : 'complaints are'} moving through the repair pipeline right now.`
                : 'All your complaints are closed. Spotted something new on the road?'}
          </p>
        </div>
        <Button asChild className="h-10 rounded-lg px-4 text-sm font-semibold">
          <Link href="/report">
            <PlusCircle className="size-4" aria-hidden="true" />
            Report road damage
          </Link>
        </Button>
      </header>

      {error === 'forbidden' && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-warning/30 bg-warning/5 px-4 py-3.5 text-sm"
        >
          <TriangleAlert className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden="true" />
          <span className="text-foreground">
            <span className="font-semibold">That area is for authority staff.</span>{' '}
            <span className="text-muted-foreground">
              Your account doesn&apos;t have access to the admin console.
            </span>
          </span>
        </div>
      )}

      {awaiting.length > 0 && (
        <Link
          href="/complaints?filter=confirm"
          className="flex items-start gap-3 rounded-xl border border-warning/30 bg-warning/5 px-4 py-3.5 text-sm transition-colors hover:border-warning/60"
        >
          <TriangleAlert className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden="true" />
          <span className="text-foreground">
            <span className="font-semibold">
              {awaiting.length} {awaiting.length === 1 ? 'repair needs' : 'repairs need'} your confirmation.
            </span>{' '}
            <span className="text-muted-foreground">
              Marked as repaired by the authority — confirm or reopen.
            </span>
          </span>
        </Link>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total complaints" value={all.length} icon={ClipboardList} tone="brand" />
        <StatCard label="In progress" value={open.length} icon={Clock3} tone="warning" />
        <StatCard label="Resolved" value={resolved.length} icon={CheckCircle2} tone="teal" />
        <StatCard
          label="Awaiting your confirmation"
          value={awaiting.length}
          icon={TriangleAlert}
          tone={awaiting.length > 0 ? 'critical' : 'default'}
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="rounded-xl border border-border bg-card shadow-[0_1px_2px_rgba(16,27,45,0.04)]">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <h2 className="text-sm font-semibold text-foreground">Recent complaints</h2>
            <Link href="/complaints" className="text-xs font-semibold text-brand hover:underline">
              View all
            </Link>
          </div>

          {all.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <p className="text-sm font-medium text-foreground">No complaints yet</p>
              <p className="mx-auto mt-1 max-w-sm text-sm leading-relaxed text-muted-foreground">
                Report a pothole, crack or waterlogged stretch with a geo-tagged photo.
              </p>
              <Button asChild className="mt-4 h-10 rounded-lg px-4 text-sm font-semibold">
                <Link href="/report">File your first complaint</Link>
              </Button>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {all.slice(0, 5).map((report) => (
                <li key={report.id}>
                  <Link
                    href={`/complaints/${report.id}`}
                    className="group flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-muted/40"
                  >
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand">
                      <CategoryIcon category={report.category} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-semibold text-foreground">
                          {CATEGORY_LABELS[report.category]}
                        </span>
                        <span className="tabular font-mono text-[11px] text-muted-foreground">
                          {report.complaint_id}
                        </span>
                      </span>
                      <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                        {report.address || 'Location recorded'} · {timeAgo(report.reported_at)}
                      </span>
                    </span>
                    <StatusBadge status={report.status} />
                    <ChevronRight
                      className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="space-y-5">
          <section className="rounded-xl border border-border bg-card shadow-[0_1px_2px_rgba(16,27,45,0.04)]">
            <div className="flex items-center gap-2 border-b border-border px-5 py-4">
              <Bell className="size-4 text-muted-foreground" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-foreground">Updates</h2>
            </div>
            {notifications.length === 0 ? (
              <p className="px-5 py-6 text-sm text-muted-foreground">
                Notifications about your complaints will show up here.
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {notifications.map((note) => {
                  const content = (
                    <>
                      <p className="flex items-start gap-2 text-sm font-medium text-foreground">
                        {!note.read_at && (
                          <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-brand" aria-hidden="true" />
                        )}
                        {note.title}
                      </p>
                      {note.body && (
                        <p className="mt-1 pl-3.5 text-xs leading-relaxed text-muted-foreground">{note.body}</p>
                      )}
                      <p className="mt-1 pl-3.5 text-[11px] text-muted-foreground">
                        {formatDateTime(note.created_at)}
                      </p>
                    </>
                  )
                  return (
                    <li key={note.id} className="px-5 py-3">
                      {note.report_id ? (
                        <Link href={`/complaints/${note.report_id}`} className="block hover:text-brand">
                          {content}
                        </Link>
                      ) : (
                        content
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          <section className="rounded-xl border border-border bg-card px-5 py-4 shadow-[0_1px_2px_rgba(16,27,45,0.04)]">
            <h2 className="text-sm font-semibold text-foreground">Account</h2>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Signed in as</dt>
                <dd className="truncate font-medium text-foreground">{session.email ?? '—'}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Role</dt>
                <dd className="font-medium text-foreground">{session.profile.role.replace(/_/g, ' ')}</dd>
              </div>
            </dl>
            {isStaff && (
              <Button asChild variant="outline" className="mt-4 h-10 w-full rounded-lg text-sm font-semibold">
                <Link href="/admin">Open review console</Link>
              </Button>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
