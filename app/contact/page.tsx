import type { Metadata } from 'next'
import Link from 'next/link'
import { PublicShell } from '@/components/landing/public-shell'
import { InfoPage } from '@/components/landing/info-page'

export const metadata: Metadata = {
  title: 'Contact & support',
  description:
    'How to get help with InfraPulse — technical support, complaint follow-up, privacy requests and urgent safety situations.',
  alternates: { canonical: '/contact' },
}

const REPO_ISSUES_URL = 'https://github.com/shshnkdixit/infrapulse-cv/issues'

export default function ContactPage() {
  return (
    <PublicShell>
      <InfoPage
        eyebrow="Support"
        title="Contact & support"
        intro="InfraPulse does not publish a phone helpline or a support email address. Here is where to go for each kind of question, without inventing contact details that do not exist."
        sections={[
          {
            heading: 'Technical problems, bugs or privacy requests',
            body: 'The project source code is public on GitHub. Open an issue at github.com/shshnkdixit/infrapulse-cv/issues and describe the problem or request — for example a page that will not load, a complaint that did not save, a translation problem, or a request to access, correct or delete your account data.',
            items: [
              'Do not paste passwords, login links, private photos or other sensitive personal information into a public issue.',
              'For account-specific requests, include only what is needed to find the account — never a password.',
            ],
          },
          {
            heading: 'Tracking a complaint or repair',
            items: [
              'Sign in and open My complaints to see the current status and timeline of your complaint.',
              'If your complaint is already assigned, the authority shown on the complaint page is the right place to ask about inspection or repair scheduling. InfraPulse records their decisions but does not control them.',
            ],
          },
          {
            heading: 'Authorities and departments',
            body: 'InfraPulse is not a government portal. Questions about road works, budgets, timelines or official complaints should go to the relevant authority through its own official channels. InfraPulse does not endorse or invent official contact details for authorities.',
          },
          {
            heading: 'Emergencies and immediate danger',
            body: 'If a road hazard has caused an accident or is an immediate danger to life, contact local emergency services or the police right away. InfraPulse is not monitored as an emergency service and complaints may take time to reach a reviewer.',
          },
          {
            heading: 'What to include in a support request',
            items: [
              'The page address (URL) where the problem occurred.',
              'What you expected to happen and what happened instead — a screenshot helps if it does not show personal data.',
              'Your complaint ID (for example IP-000123) if the issue is about a specific complaint.',
              'The language you were using (English or Hindi) and the device or browser.',
            ],
          },
        ]}
        footnote={
          <>
            Open a support issue:{' '}
            <a
              href={REPO_ISSUES_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-brand hover:underline"
            >
              github.com/shshnkdixit/infrapulse-cv/issues
            </a>
            . You can also review the <Link href="/help" className="font-medium text-brand hover:underline">Help &amp; user guide</Link>, <Link href="/privacy" className="font-medium text-brand hover:underline">Privacy policy</Link> and <Link href="/terms" className="font-medium text-brand hover:underline">Terms of use</Link>.
          </>
        }
      />
    </PublicShell>
  )
}
