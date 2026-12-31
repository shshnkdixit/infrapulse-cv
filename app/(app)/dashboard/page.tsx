import type { Metadata } from 'next'
import Link from 'next/link'
import { Bell, CheckCircle2, ChevronRight, ClipboardList, Clock3, PlusCircle, ShieldCheck, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { StatCard } from '@/components/layout-kit'
import { StatusBadge } from '@/components/status-badge'
import { CategoryIcon } from '@/components/category-icon'
import { NearbyHazards } from '@/components/map/nearby-hazards'
import { requireUser } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { getDictionary } from '@/lib/i18n-server'
import { categoryLabel } from '@/lib/i18n'
import {
  formatDateTime,
  isStaffRole,
  timeAgo,
  type Category,
  type ReportStatus,
} from '@/lib/domain'

export const metadata: Metadata = {
  title: 'Overview',
  description: 'Your road complaint overview for Kanpur.',
  robots: { index: false, follow: false },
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

const VERIFIED: ReportStatus[] = [
  'verified',
  'authority_assigned',
  'in_progress',
  'repair_completed',
  'awaiting_confirmation',
  'resolved',
]

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const session = await requireUser('/dashboard')
  const { error } = await searchParams
  const { locale, dict } = await getDictionary()
  const copy = dict.app.dashboard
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
  const verified = all.filter((report) => VERIFIED.includes(report.status))
  const resolved = all.filter((report) => report.status === 'resolved')
  const awaiting = all.filter((report) => report.status === 'awaiting_confirmation')

  const firstName = session.profile.full_name?.split(' ')[0] ?? 'there'
  const lead =
    all.length === 0
      ? copy.leadEmpty
      : open.length > 0
        ? (open.length === 1 ? copy.leadOpenOne : copy.leadOpenOther).replace('{count}', String(open.length))
        : copy.leadClosed

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.18em] text-brand uppercase">{copy.eyebrow}</p>
          <h1 className="mt-1.5 font-heading text-2xl font-semibold text-ink sm:text-3xl">
            {copy.greeting.replace('{name}', firstName)}
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">{lead}</p>
        </div>
        <Button asChild className="h-10 rounded-lg px-4 text-sm font-semibold">
          <Link href="/report">
            <PlusCircle className="size-4" aria-hidden="true" />
            {copy.reportDamage}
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
            <span className="font-semibold">{copy.forbiddenTitle}</span>{' '}
            <span className="text-muted-foreground">{copy.forbiddenBody}</span>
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
              {(awaiting.length === 1 ? copy.awaitingOne : copy.awaitingOther).replace(
                '{count}',
                String(awaiting.length),
              )}
            </span>{' '}
            <span className="text-muted-foreground">{copy.awaitingBody}</span>
          </span>
        </Link>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label={copy.statTotal} value={all.length} icon={ClipboardList} tone="brand" />
        <StatCard label={copy.statInProgress} value={open.length} icon={Clock3} tone="warning" />
        <StatCard label={copy.statVerified} value={verified.length} icon={ShieldCheck} tone="teal" />
        <StatCard label={copy.statResolved} value={resolved.length} icon={CheckCircle2} tone="teal" />
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="rounded-xl border border-border bg-card shadow-[0_1px_2px_rgba(16,27,45,0.04)]">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <h2 className="text-sm font-semibold text-foreground">{copy.recent}</h2>
            <Link href="/complaints" className="text-xs font-semibold text-brand hover:underline">
              {copy.viewAll}
            </Link>
          </div>

          {all.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <p className="text-sm font-medium text-foreground">{copy.noComplaints}</p>
              <p className="mx-auto mt-1 max-w-sm text-sm leading-relaxed text-muted-foreground">
                {copy.noComplaintsHint}
              </p>
              <Button asChild className="mt-4 h-10 rounded-lg px-4 text-sm font-semibold">
                <Link href="/report">{copy.fileFirst}</Link>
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
                          {categoryLabel(locale, report.category)}
                        </span>
                        <span className="tabular font-mono text-[11px] text-muted-foreground">
                          {report.complaint_id}
                        </span>
                      </span>
                      <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                        {report.address || copy.locationRecorded} · {timeAgo(report.reported_at)}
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
              <h2 className="text-sm font-semibold text-foreground">{copy.updates}</h2>
            </div>
            {notifications.length === 0 ? (
              <p className="px-5 py-6 text-sm text-muted-foreground">{copy.noUpdates}</p>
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
            <h2 className="text-sm font-semibold text-foreground">{copy.account}</h2>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">{copy.signedInAs}</dt>
                <dd className="truncate font-medium text-foreground">{session.email ?? '—'}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">{copy.role}</dt>
                <dd className="font-medium text-foreground">{dict.roles[session.profile.role]}</dd>
              </div>
            </dl>
            {isStaff && (
              <Button asChild variant="outline" className="mt-4 h-10 w-full rounded-lg text-sm font-semibold">
                <Link href="/admin">{copy.openReview}</Link>
              </Button>
            )}
          </section>
        </div>
      </div>

      <NearbyHazards locale={locale} />
    </div>
  )
}
