import type { Metadata } from 'next'
import Link from 'next/link'
import { PublicShell } from '@/components/landing/public-shell'
import { InfoPage } from '@/components/landing/info-page'

export const metadata: Metadata = {
  title: 'Terms of use',
  description:
    'How InfraPulse may be used, what its verification and tracking features do — and do not — promise, and the responsibilities of people who report road damage.',
  alternates: { canonical: '/terms' },
}

export default function TermsPage() {
  return (
    <PublicShell>
      <InfoPage
        eyebrow="Legal"
        title="Terms of use"
        updated="31 December 2026"
        intro="These plain-language terms describe the intended use of InfraPulse, a civic road-damage reporting platform for Kanpur. By creating an account or filing a complaint you agree to use the platform in good faith and in line with these terms. They are not legal advice."
        sections={[
          {
            heading: 'What InfraPulse is — and is not',
            items: [
              'InfraPulse is a civic reporting and tracking tool. It helps citizens record road damage and helps reviewers route and track complaints with the authority that owns the road.',
              'InfraPulse is not a government portal and is not an official complaint system of Kanpur Municipal Corporation, UP PWD, NHAI or Kanpur Development Authority. Unless an authority officially says otherwise, there is no partnership or endorsement.',
              'An InfraPulse complaint ID (for example IP-000123) is a reference inside this platform only. It is not an official government complaint number.',
            ],
          },
          {
            heading: 'Acceptable use',
            items: [
              'Submit only genuine road-damage reports. Knowingly filing false, misleading, duplicated or abusive complaints is a misuse of the civic system and may lead to account restrictions.',
              'Upload only photos you are entitled to share. Do not upload private documents, images of people that are not needed to show the damage, or content that is unlawful or offensive.',
              'Do not attempt to access other users’ accounts or data, bypass access controls, scrape the service at scale, or interfere with its normal operation.',
              'Keep your login details private. Tell us through the support page if you believe your account has been misused.',
            ],
          },
          {
            heading: 'Your content',
            body: 'You keep ownership of the photos and descriptions you submit. By submitting them you give InfraPulse permission to store, process, display and share that content as needed to operate the complaint workflow — including showing authorised reviewers and assigned contractors the information required to handle the complaint, and showing the public fields of a complaint you chose to make public.',
          },
          {
            heading: 'Automated verification is advisory',
            items: [
              'Duplicate-image checks, metadata checks, GPS and timestamp comparisons, road-scene checks and AI damage detection are support tools for human reviewers. They can be incomplete, unavailable or wrong.',
              'An AI-generated-image suspicion or any other flag is never treated as proof of fraud and does not automatically reject a complaint.',
              'Honest submissions may occasionally be flagged for review. Nothing in the platform guarantees that a photo will be accepted without review.',
            ],
          },
          {
            heading: 'No guarantee of repair or response time',
            items: [
              'Complaints are routed to the authority recorded as the road owner. Repair decisions, budgets and timelines belong to those authorities and contractors, not to InfraPulse.',
              'Statuses, timelines and resolution figures show the information recorded on the platform at that moment. They are not a promise that a repair will happen by a particular date.',
              'The optional Android “Drive Mode” app records sensor-based signals only with your consent. Sensor events are candidates for review and never become a complaint on their own without the platform’s corroboration rules and human review.',
            ],
          },
          {
            heading: 'Accounts and availability',
            items: [
              'Provide accurate account details and keep them up to date.',
              'Accounts that misuse the platform or submit fraudulent content may be disabled.',
              'InfraPulse is provided “as is”. Features may depend on third-party infrastructure (hosting, authentication, AI backends) and may be changed, suspended or unavailable at times.',
            ],
          },
          {
            heading: 'Third-party links',
            body: 'Pages on this platform may link to external sites or official authority channels. Those sites are outside our control and their own terms and privacy practices apply.',
          },
          {
            heading: 'Changes and contact',
            body: 'If these terms change, this page will be updated and the date above changed. For questions or problems, use the support page.',
          },
        ]}
        footnote={
          <>
            See also the <Link href="/privacy" className="font-medium text-brand hover:underline">Privacy policy</Link>, the <Link href="/help" className="font-medium text-brand hover:underline">Help &amp; user guide</Link>, or <Link href="/contact" className="font-medium text-brand hover:underline">Contact &amp; support</Link>.
          </>
        }
      />
    </PublicShell>
  )
}
