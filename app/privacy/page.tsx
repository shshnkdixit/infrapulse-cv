import type { Metadata } from 'next'
import Link from 'next/link'
import { PublicShell } from '@/components/landing/public-shell'
import { InfoPage } from '@/components/landing/info-page'

export const metadata: Metadata = {
  title: 'Privacy policy',
  description:
    'What data InfraPulse collects when you report road damage, what is shown publicly and how your photos and details are protected.',
  alternates: { canonical: '/privacy' },
}

export default function PrivacyPage() {
  return (
    <PublicShell>
      <InfoPage
        eyebrow="Legal"
        title="Privacy policy"
        updated="31 December 2026"
        intro="InfraPulse is a civic road-damage reporting platform for Kanpur. This page explains, in plain language, what information the platform holds, why it is needed and what other people can see. It is a description of how the platform works today, not legal advice."
        sections={[
          {
            heading: 'Information we collect',
            items: [
              'Account details you provide when signing up or updating your profile: full name, email address and an optional mobile number and city.',
              'Complaint details: damage category, description, severity you selected, map coordinates, optional address and landmark, and the date the complaint was submitted.',
              'Evidence photos you upload, including file contents and your device’s capture timestamp, and optional photo location details shared by your browser.',
              'Automated screening results: duplicate and near-duplicate hashes, metadata and capture-time consistency checks, and any damage-analysis results produced by the configured AI backend. These are advisory signals for human reviewers.',
              'Drive Mode data, only if the optional Android app is used with your consent: sensor-derived event summaries (classification, confidence, peak accelerometer/gyroscope values and optional features), location, accuracy, timestamps and device/app identifiers.',
              'In-app notifications, audit records of privileged actions and basic server logs needed to operate and secure the service.',
            ],
          },
          {
            heading: 'How we use it',
            items: [
              'To show your complaint to you and track it from submission to confirmation.',
              'To run duplicate and authenticity screening and to route the complaint to the recorded road-owning authority and its authorised reviewers.',
              'To let authorised staff review, assign and resolve complaints, and let an assigned contractor upload repair evidence.',
              'To show aggregate public statistics and, for complaints you choose to make public, a public map entry.',
            ],
          },
          {
            heading: 'What is shown publicly',
            body: 'If you leave “Show on the public complaint map” switched on, the complaint appears on the public map and transparency dashboard. A public entry shows the complaint ID, damage category, severity, status, coordinates and any address or landmark you entered, timestamps, the authority that owns the road, ownership status and the AI screening status. Your name, email, phone number and photos are not shown publicly.',
            items: [
              'Complaints marked private are visible to you and to authorised reviewers who need them to process the complaint — they are not shown on the public map.',
              'Evidence photos are stored in a private storage bucket and are only served to allowed viewers through short-lived signed links.',
              'The public transparency dashboard uses aggregated counts only; it does not show reporter identity or private evidence.',
            ],
          },
          {
            heading: 'Who can see your data',
            items: [
              'You: your complaints, evidence, notifications and profile.',
              'Authorised authority staff (department officers, admins and super admins): the information needed to review, route and track complaints.',
              'An assigned contractor: the complaint details and evidence needed to carry out that repair task.',
              'The public: only the public complaint fields described above.',
              'Service providers that host and operate the platform — our Supabase hosting provider (database, authentication and file storage), our Vercel hosting provider, and the configured AI analysis backend if one is enabled. When AI analysis runs, the evidence image is sent to that backend. Basemap tiles are loaded from OpenStreetMap.',
            ],
          },
          {
            heading: 'What we do not do',
            items: [
              'We do not sell your personal information.',
              'We do not show your name, contact details or evidence photos on public pages.',
              'We do not treat an automated flag or AI suspicion as proof that a complaint is false; flagged items are reviewed by a person.',
            ],
          },
          {
            heading: 'Retention and your choices',
            body: 'Complaint records, verification results and audit entries are kept so the public record of a repair stays intact. You can edit your name, phone number and city from your profile at any time, and choose whether each new complaint is public or private. To ask for a copy, correction or deletion of your account data, contact us through the support page.',
          },
          {
            heading: 'Security',
            body: 'Access to data is controlled by role-based server checks and database row-level security, and privileged keys are kept server-side. No online service is perfectly secure, so please avoid uploading unrelated personal documents or photographs of people that are not needed to describe the road damage.',
          },
          {
            heading: 'Changes to this policy',
            body: 'If the way InfraPulse handles data changes, this page will be updated and the date above changed.',
          },
        ]}
        footnote={
          <>
            Questions about this policy? See <Link href="/contact" className="font-medium text-brand hover:underline">Contact &amp; support</Link> or read the <Link href="/terms" className="font-medium text-brand hover:underline">Terms of use</Link>.
          </>
        }
      />
    </PublicShell>
  )
}
