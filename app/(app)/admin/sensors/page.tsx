import type { Metadata } from 'next'
import Link from 'next/link'
import { RadioTower, Smartphone } from 'lucide-react'
import { EmptyState, PageHeader, SectionCard, StatCard } from '@/components/layout-kit'
import { PromoteSensorsButton } from '@/components/admin/ops-controls'
import { requireStaff } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { getAiServiceHealth } from '@/lib/ai/service'
import { formatDateTime } from '@/lib/domain'

export const metadata: Metadata = {
  title: 'Sensor events & AI service',
  description: 'Drive Mode sensor detections, verification pipeline status and AI model health.',
}

const STATUS_STYLES: Record<string, string> = {
  pending: 'bg-muted text-muted-foreground',
  corroborated: 'bg-brand/10 text-brand',
  review_required: 'bg-warning/10 text-warning',
  rejected: 'bg-critical/10 text-critical',
  promoted: 'bg-success/10 text-success',
}

export default async function SensorsPage() {
  await requireStaff('/admin/sensors')
  const admin = createAdminClient()

  const [eventsResult, devicesResult, eventsCountResult, countsResult, aiHealth] = await Promise.all([
    admin
      .from('sensor_events')
      .select(
        'id, detected_at, classification, confidence, verification_status, verification_reason, corroboration_count, report_id, device:sensor_devices(device_id, platform, app_version), report:road_reports(complaint_id)',
      )
      .order('detected_at', { ascending: false })
      .limit(60),
    admin.from('sensor_devices').select('id', { count: 'exact', head: true }),
    admin.from('sensor_events').select('id', { count: 'exact', head: true }),
    admin.from('sensor_events').select('verification_status'),
    getAiServiceHealth(),
  ])

  const events = (eventsResult.data ?? []) as unknown as {
    id: string
    detected_at: string
    classification: string
    confidence: number
    verification_status: string
    verification_reason: string | null
    corroboration_count: number
    report_id: string | null
    device: { device_id: string; platform: string; app_version: string | null } | null
    report: { complaint_id: string } | null
  }[]

  const counts = ((countsResult.data ?? []) as { verification_status: string }[]).reduce<Record<string, number>>(
    (acc, row) => {
      acc[row.verification_status] = (acc[row.verification_status] ?? 0) + 1
      return acc
    },
    {},
  )

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Drive Mode pipeline"
        title="Sensor events & AI service"
        description="Civilian phones running Drive Mode report acceleration and gyroscope events. Events are verified server-side and only corroborated clusters become complaints for human review."
        actions={<PromoteSensorsButton />}
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Registered devices" value={devicesResult.count ?? 0} icon={Smartphone} tone="brand" />
        <StatCard label="Events total" value={eventsCountResult.count ?? 0} icon={RadioTower} />
        <StatCard label="Corroborated" value={counts.corroborated ?? 0} hint="Eligible for promotion" tone="teal" />
        <StatCard label="Awaiting review" value={counts.review_required ?? 0} hint="Unknown or moderate-confidence signals" tone="warning" />
      </div>

      <SectionCard
        title="AI road-damage service"
        description="The self-hosted YOLO service is optional. When it is unavailable the complaint pipeline falls back to the AI Gateway vision model."
      >
        <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="text-xs text-muted-foreground uppercase">Configured</dt>
            <dd className="mt-0.5 font-medium text-foreground">{aiHealth.configured ? 'Yes (AI_SERVICE_URL)' : 'No'}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground uppercase">Reachable</dt>
            <dd className="mt-0.5 font-medium text-foreground">{aiHealth.reachable ? 'Yes' : 'No'}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground uppercase">Trained model</dt>
            <dd className="mt-0.5 font-medium text-foreground">
              {aiHealth.model_loaded ? `${aiHealth.model_version} (${aiHealth.dataset ?? 'dataset unrecorded'})` : 'Not loaded'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground uppercase">Notes</dt>
            <dd className="mt-0.5 text-muted-foreground">{aiHealth.detail ?? 'Service healthy.'}</dd>
          </div>
        </dl>
      </SectionCard>

      <SectionCard title="Latest sensor events" bodyClassName="px-0 py-0">
        {events.length === 0 ? (
          <EmptyState
            icon={RadioTower}
            title="No sensor events received yet"
            description="Install the Android Drive Mode app, sign in, grant consent and start a drive. Synced events appear here with their verification outcome."
            className="m-4 border-0"
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="border-b border-border text-xs tracking-wide text-muted-foreground uppercase">
                <tr>
                  <th className="px-5 py-3 font-medium">Detected</th>
                  <th className="px-5 py-3 font-medium">Class</th>
                  <th className="px-5 py-3 font-medium">Confidence</th>
                  <th className="px-5 py-3 font-medium">Device</th>
                  <th className="px-5 py-3 font-medium">Verification</th>
                  <th className="px-5 py-3 font-medium">Complaint</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {events.map((event) => (
                  <tr key={event.id}>
                    <td className="px-5 py-3 whitespace-nowrap text-muted-foreground">{formatDateTime(event.detected_at)}</td>
                    <td className="px-5 py-3 capitalize text-foreground">{event.classification.replace('_', ' ')}</td>
                    <td className="tabular px-5 py-3 text-muted-foreground">{Math.round(event.confidence * 100)}%</td>
                    <td className="px-5 py-3 text-xs text-muted-foreground">
                      {event.device ? `${event.device.platform} · ${event.device.app_version ?? 'unknown build'}` : 'Unknown'}
                    </td>
                    <td className="max-w-md px-5 py-3">
                      <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[event.verification_status] ?? 'bg-muted text-muted-foreground'}`}>
                        {event.verification_status.replace('_', ' ')}
                      </span>
                      {event.verification_reason && (
                        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{event.verification_reason}</p>
                      )}
                    </td>
                    <td className="px-5 py-3">
                      {event.report ? (
                        <Link href={`/admin/complaints/${event.report_id}`} className="text-brand hover:underline">
                          {event.report.complaint_id}
                        </Link>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>
    </div>
  )
}
