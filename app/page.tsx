import type { Metadata } from 'next'
import { getSession } from '@/lib/auth'
import { getPublicStats } from '@/lib/data/public'
import {
  Authorities,
  Capabilities,
  ClosingCta,
  Hero,
  HowItWorks,
  Problem,
} from '@/components/landing/sections'
import { SiteFooter } from '@/components/landing/site-footer'
import { SiteHeader } from '@/components/landing/site-header'

export const metadata: Metadata = {
  title: 'InfraPulse — Every Road Matters. Every Report Counts.',
  description:
    'Report potholes and road damage in Kanpur, track every complaint from AI verification to confirmed repair, and see the city-wide complaint map.',
}

export default async function LandingPage() {
  const [session, stats] = await Promise.all([getSession(), getPublicStats()])

  return (
    <div className="flex min-h-svh flex-col bg-background">
      <SiteHeader signedIn={Boolean(session)} />
      <main className="flex-1">
        <Hero stats={stats} />
        <Problem />
        <HowItWorks />
        <Capabilities />
        <Authorities />
        <ClosingCta />
      </main>
      <SiteFooter />
    </div>
  )
}
