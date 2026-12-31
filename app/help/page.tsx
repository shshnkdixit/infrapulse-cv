import type { Metadata } from 'next'
import Link from 'next/link'
import { PublicShell } from '@/components/landing/public-shell'
import { InfoPage } from '@/components/landing/info-page'

export const metadata: Metadata = {
  title: 'Help & user guide',
  description:
    'How to report road damage, track a complaint, understand statuses, what AI verification can and cannot tell you, and how Drive Mode works.',
  alternates: { canonical: '/help' },
}

export default function HelpPage() {
  return (
    <PublicShell>
      <InfoPage
        eyebrow="Guide"
        title="Help & user guide"
        intro="Everything you need to know to report road damage, follow a complaint and understand what the platform does with your evidence — and what it cannot promise."
        sections={[
          {
            heading: 'Reporting road damage',
            items: [
              'Create a free account, then choose Report road damage from your dashboard or the home page.',
              'Add one to three clear photos of the damage. Taking a photo in the app records the capture time; only the photo is stored — it is never published on the public site.',
              'Pick the closest damage category and how serious it looks, then describe what you see. The description needs at least 10 characters.',
              'Set the location by allowing location access while you are at the spot, or type the latitude and longitude yourself. Choose the road or stretch if you know it.',
              'Choose whether the complaint should appear on the public map. Private complaints are only visible to you and the reviewers who handle them.',
              'Submit the complaint. The platform returns a complaint ID (such as IP-000123) only after it has been saved — if saving fails, you will see an error and no false success.',
            ],
          },
          {
            heading: 'What happens after you submit',
            items: [
              'Automated screening checks the photo for duplicates, re-used images, timestamp and location consistency, and visible road damage. Results are advisory and can show as not configured or failed when no AI backend is available — a reviewer still looks at the complaint.',
              'The complaint is matched to a recorded road segment and its verified owner (Kanpur Municipal Corporation, UP PWD, NHAI or Kanpur Development Authority). If ownership is unclear, it goes to a human ownership-verification queue.',
              'A reviewer at the authority verifies the complaint and an administrator or officer assigns it to a department and, where applicable, a contractor.',
              'Repair work is tracked as a task with before, progress and after photographs. A human reviews the before/after evidence.',
              'Once the work is marked complete, the complaint waits for your confirmation. You can confirm the repair or reopen the complaint if it is incomplete.',
            ],
          },
          {
            heading: 'Complaint statuses',
            items: [
              'Submitted → AI Verification → Pending Review: the complaint is saved and being checked.',
              'Verified → Authority Assigned → In Progress → Repair Completed → Awaiting Confirmation → Resolved: the complaint is moving through review, assignment and repair.',
              'Rejected: a reviewer found it not to be a valid road-damage complaint; Duplicate: it matches an existing complaint; On Hold and Reopened: the process is paused or has been restarted; Escalated: the resolution window in the service-level policy was missed and a senior officer was notified.',
            ],
          },
          {
            heading: 'What automated verification can and cannot tell you',
            items: [
              'Duplicate checks compare exact file hashes and visual fingerprints to spot re-used or re-saved photos.',
              'Metadata and location checks look for inconsistent capture time or coordinates; missing metadata raises a caution, not a rejection.',
              'AI damage detection can be unavailable — for example, if no trained model or AI service is configured. In that case the complaint is reviewed manually and the AI status says so honestly.',
              'No automated check can guarantee authenticity. Suspicion flags are prompts for human review, and an image being flagged as AI-generated is never treated as proof on its own.',
            ],
          },
          {
            heading: 'Drive Mode (Android)',
            items: [
              'Drive Mode is an optional Android app that uses your phone’s accelerometer and gyroscope while you drive, with your explicit consent, to flag possible pothole, speed-breaker or rough-road events.',
              'Events are stored on the device while offline and synced in the background once signed in. Sync is idempotent, so retries do not create duplicates.',
              'Sensor events are only candidates. A single uncorroborated detection is not shown as a complaint; corroborated clusters can be promoted to a complaint for human review, clearly labelled as sensor-detected with no photo.',
              'The Android app needs a trained on-device classifier file to emit any events. That model asset is not bundled in this repository, so Drive Mode stays silent until one is installed and calibrated. It does not invent sensor readings.',
            ],
          },
          {
            heading: 'Notifications and tracking',
            items: [
              'In-app notifications appear under Notifications when a complaint is received, assigned, updated or awaiting confirmation.',
              'Email, SMS and push delivery are not enabled unless a delivery provider has been configured and confirmed. The platform will not claim a message was delivered otherwise.',
              'Open My complaints to see every complaint you filed, its status and its timeline. Public complaints also appear on the live map and transparency dashboard without your personal details.',
            ],
          },
          {
            heading: 'Roles on the platform',
            items: [
              'Citizen: files complaints, tracks them and confirms or disputes repairs.',
              'Department Officer: reviews and progresses complaints within the authority desk.',
              'Contractor: accepts assigned repair tasks, uploads evidence and submits completion.',
              'Admin and Super Admin: manage assignments, authorities, users, audit logs and platform settings.',
            ],
          },
          {
            heading: 'Privacy and limitations',
            items: [
              'Public map entries show category, severity, status, location and authority — never your name, email, phone or photos. See the Privacy policy for the full description.',
              'InfraPulse is not a government portal and its complaint IDs are not official government numbers. Repair decisions remain with the authorities.',
              'If automatic AI screening is unavailable or a model is not trained, nothing is fabricated: the complaint simply waits for a person to review it.',
            ],
          },
        ]}
        footnote={
          <>
            Still stuck? Visit <Link href="/contact" className="font-medium text-brand hover:underline">Contact &amp; support</Link> or read the <Link href="/privacy" className="font-medium text-brand hover:underline">Privacy policy</Link> and <Link href="/terms" className="font-medium text-brand hover:underline">Terms of use</Link>.
          </>
        }
      />
    </PublicShell>
  )
}
