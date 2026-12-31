import type { Metadata } from 'next'
import Link from 'next/link'
import { BarChart3, Clock3, MapPin, ShieldCheck } from 'lucide-react'
import { getSession } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { SiteHeader } from '@/components/landing/site-header'
import { SiteFooter } from '@/components/landing/site-footer'
import { StatCard } from '@/components/layout-kit'
import { CATEGORY_LABELS, formatHours, type Category } from '@/lib/domain'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Public transparency dashboard',
  description:
    'Live road complaint totals, resolution times, department performance and damage hotspots for Kanpur — computed only from real complaint records.',
  alternates: { canonical: '/transparency' },
}

type Dashboard = {
  stats?: {
    total_reports?: number
    resolved_reports?: number
    verified_reports?: number
    in_progress_reports?: number
    pending_reports?: number
    critical_open_reports?: number
    avg_resolution_hours?: number | null
    refreshed_at?: string
  }
  departments?: { authority_name: string; total: number; resolved: number; avg_resolution_hours: number | null }[]
  hotspots?: { area: string; reports: number; high_severity: number; has_open: boolean }[]
  monthly?: { month: string; reported: number; resolved: number }[]
  categories?: { category: Category; total: number }[]
}

export default async function TransparencyPage() {
  const [session, dashboard] = await Promise.all([getSession(), loadDashboard()])
  const stats = dashboard.stats ?? {}
  const departments = dashboard.departments ?? []
  const hotspots = dashboard.hotspots ?? []
  const monthly = dashboard.monthly ?? []
  const categories = dashboard.categories ?? []

  const maxMonthly = Math.max(1, ...monthly.map((point) => point.reported))
  const maxCategory = Math.max(1, ...categories.map((item) => item.total))

  return (
    <div className="flex min-h-svh flex-col bg-background">
      <SiteHeader signedIn={Boolean(session)} />

      <main id="main-content" className="flex-1">
        <div className="mx-auto w-full max-w-6xl space-y-8 px-4 py-8 sm:px-6">
          <header className="max-w-2xl">
            <p className="text-[11px] font-semibold tracking-[0.18em] text-brand uppercase">Public transparency</p>
            <h1 className="mt-1.5 font-heading text-2xl font-semibold text-ink sm:text-3xl">
              Kanpur&apos;s road complaints, in the open
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Every figure below is aggregated from live public complaint records. No sample or demo data is mixed in.
              Private reporter details and confidential evidence are never shown.
            </p>
          </header>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label="Reported issues" value={stats.total_reports ?? 0} icon={BarChart3} tone="brand" />
            <StatCard label="Verified" value={stats.verified_reports ?? 0} icon={ShieldCheck} tone="teal" />
            <StatCard label="Resolved" value={stats.resolved_reports ?? 0} icon={ShieldCheck} tone="teal" />
            <StatCard
              label="Avg. resolution"
              value={formatHours(stats.avg_resolution_hours ?? null)}
              icon={Clock3}
              tone="default"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <StatCard label="Pending review" value={stats.pending_reports ?? 0} />
            <StatCard label="In progress" value={stats.in_progress_reports ?? 0} />
            <StatCard label="Critical & open" value={stats.critical_open_reports ?? 0} tone={(stats.critical_open_reports ?? 0) > 0 ? 'critical' : 'default'} />
          </div>

          <section className="grid gap-5 lg:grid-cols-2">
            <div className="rounded-xl border border-border bg-card p-5">
              <h2 className="text-sm font-semibold text-foreground">Department-wise performance</h2>
              {departments.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">No complaints routed to authorities yet.</p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-border text-xs text-muted-foreground uppercase">
                      <tr>
                        <th className="py-2 pr-4 font-medium">Authority</th>
                        <th className="py-2 pr-4 font-medium">Total</th>
                        <th className="py-2 pr-4 font-medium">Resolved</th>
                        <th className="py-2 font-medium">Avg. time</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {departments.map((dept) => (
                        <tr key={dept.authority_name}>
                          <td className="py-2.5 pr-4 font-medium text-foreground">{dept.authority_name}</td>
                          <td className="tabular py-2.5 pr-4 text-muted-foreground">{dept.total}</td>
                          <td className="tabular py-2.5 pr-4 text-muted-foreground">{dept.resolved}</td>
                          <td className="py-2.5 text-muted-foreground">{formatHours(dept.avg_resolution_hours)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-border bg-card p-5">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <MapPin className="size-4 text-muted-foreground" aria-hidden="true" />
                Road damage hotspots
              </h2>
              {hotspots.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">No repeat locations reported yet.</p>
              ) : (
                <ul className="mt-3 space-y-2.5 text-sm">
                  {hotspots.map((spot) => (
                    <li key={spot.area} className="flex items-start justify-between gap-3">
                      <span className="min-w-0">
                        <span className="block truncate font-medium text-foreground">{spot.area}</span>
                        <span className="text-xs text-muted-foreground">
                          {spot.reports} report{spot.reports === 1 ? '' : 's'} · {spot.high_severity} high severity
                        </span>
                      </span>
                      {spot.has_open && (
                        <span className="shrink-0 rounded-full bg-warning/10 px-2 py-0.5 text-[11px] font-medium text-warning">
                          Open
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          <section className="grid gap-5 lg:grid-cols-2">
            <div className="rounded-xl border border-border bg-card p-5">
              <h2 className="text-sm font-semibold text-foreground">Monthly trend</h2>
              {monthly.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">Historical trends appear once complaints are recorded.</p>
              ) : (
                <ul className="mt-4 flex items-end gap-2 overflow-x-auto pb-1" aria-label="Reports per month">
                  {monthly.map((point) => (
                    <li key={point.month} className="flex min-w-9 flex-1 flex-col items-center gap-1.5">
                      <span className="tabular text-[11px] text-muted-foreground">{point.reported}</span>
                      <span
                        className="w-full rounded-t bg-brand/70"
                        style={{ height: `${Math.max(6, Math.round((point.reported / maxMonthly) * 96))}px` }}
                        aria-hidden="true"
                      />
                      <span className="text-[10px] text-muted-foreground">{point.month.slice(5)}/{point.month.slice(2, 4)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-xl border border-border bg-card p-5">
              <h2 className="text-sm font-semibold text-foreground">Complaints by damage type</h2>
              {categories.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">No complaints to break down yet.</p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {categories.map((item) => (
                    <li key={item.category}>
                      <div className="flex items-baseline justify-between gap-3 text-sm">
                        <span className="text-foreground">{CATEGORY_LABELS[item.category] ?? item.category}</span>
                        <span className="tabular text-xs text-muted-foreground">{item.total}</span>
                      </div>
                      <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-muted" aria-hidden="true">
                        <div className="h-full rounded-full bg-teal" style={{ width: `${Math.round((item.total / maxCategory) * 100)}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-border bg-card px-5 py-4 sm:flex-row sm:items-center">
            <p className="text-sm text-muted-foreground">
              Spotted a hazard that is not on the list? Report it with a geo-tagged photo.
            </p>
            <Link
              href={session ? '/report' : '/signup'}
              className="inline-flex h-10 items-center rounded-lg bg-ink px-4 text-sm font-semibold text-white transition-colors hover:bg-ink-soft"
            >
              Report road damage
            </Link>
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  )
}

async function loadDashboard(): Promise<Dashboard> {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase.rpc('get_public_dashboard')
    if (error || !data) return {}
    return data as Dashboard
  } catch {
    return {}
  }
}
