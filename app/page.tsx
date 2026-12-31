import type { Metadata } from 'next'
import { getSession } from '@/lib/auth'
import { getPublicStats } from '@/lib/data/public'
import { getDictionary } from '@/lib/i18n-server'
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
  alternates: { canonical: '/' },
}

export default async function LandingPage() {
  const [session, stats, { locale, dict }] = await Promise.all([
    getSession(),
    getPublicStats(),
    getDictionary(),
  ])

  return (
    <div lang={locale} className="flex min-h-svh flex-col bg-background">
      <SiteHeader signedIn={Boolean(session)} />
      <main id="main-content" className="flex-1">
        <Hero stats={stats} dict={dict} />
        <Problem dict={dict} />
        <HowItWorks dict={dict} />
        <Capabilities dict={dict} />
        <Authorities dict={dict} />
        <ClosingCta dict={dict} />
      </main>
      <SiteFooter />
    </div>
  )
}
