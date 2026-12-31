import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { getSession } from '@/lib/auth'
import { getPublicMapReports, getPublicStats } from '@/lib/data/public'
import { PublicMap } from '@/components/map/public-map'
import { NearbyHazards } from '@/components/map/nearby-hazards'
import { SiteHeader } from '@/components/landing/site-header'
import { SiteFooter } from '@/components/landing/site-footer'
import { formatHours } from '@/lib/domain'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Live road complaint map',
  description:
    'See every pothole, crack and road hazard reported in Kanpur, what authority owns it and whether the repair is confirmed.',
  alternates: { canonical: '/map' },
}

export default async function MapPage() {
  const [session, reports, stats] = await Promise.all([
    getSession(),
    getPublicMapReports(),
    getPublicStats(),
  ])

  return (
    <div className="flex min-h-svh flex-col bg-background">
      <SiteHeader signedIn={Boolean(session)} />

      <main id="main-content" className="flex-1">
        <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6">
          <header className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl">
              <p className="text-[11px] font-semibold tracking-[0.18em] text-brand uppercase">
                Live complaint map
              </p>
              <h1 className="mt-1.5 font-heading text-2xl font-semibold text-ink sm:text-3xl">
                See what Kanpur&apos;s roads are telling us
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Every publicly shared complaint is plotted at its reported location. Open a point to see
                the damage type, severity, the authority responsible and whether the repair is confirmed.
              </p>
            </div>

            <dl className="flex flex-wrap gap-x-6 gap-y-2 md:justify-end">
              <div>
                <dt className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                  Public complaints
                </dt>
                <dd className="tabular font-heading text-xl font-semibold text-foreground">
                  {stats.total_reports}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                  Resolved
                </dt>
                <dd className="tabular font-heading text-xl font-semibold text-teal">
                  {stats.resolved_reports}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                  Avg. repair time
                </dt>
                <dd className="tabular font-heading text-xl font-semibold text-foreground">
                  {stats.avg_resolution_hours ? formatHours(stats.avg_resolution_hours) : '—'}
                </dd>
              </div>
            </dl>
          </header>

          <PublicMap reports={reports} />

          <NearbyHazards />

          <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-border bg-card px-5 py-4 sm:flex-row sm:items-center">
            <p className="text-sm text-muted-foreground">
              Missing a hazard you drive past every day? Filing takes about a minute.
            </p>
            <Link
              href={session ? '/report' : '/signup'}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-ink px-4 text-sm font-semibold text-white transition-colors hover:bg-ink-soft"
            >
              Report road damage
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  )
}
