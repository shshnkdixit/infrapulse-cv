import type { Metadata } from 'next'
import Link from 'next/link'
import { MapPinned } from 'lucide-react'
import { EmptyState, PageHeader, SectionCard } from '@/components/layout-kit'
import { OwnershipResolver } from '@/components/admin/ops-controls'
import { requireStaff } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { CATEGORY_LABELS, formatDateTime, type Category } from '@/lib/domain'

export const metadata: Metadata = {
  title: 'Ownership verification queue',
  description: 'Complaints whose road ownership could not be resolved from recorded GIS segments.',
}

type QueueRow = {
  id: string
  reason: string
  created_at: string
  candidate_segment_id: string | null
  report: {
    id: string
    complaint_id: string
    category: Category
    severity: string
    status: string
    address: string | null
    landmark: string | null
    latitude: number
    longitude: number
  } | null
  segment: { name: string; road_code: string | null } | null
}

export default async function OwnershipQueuePage() {
  await requireStaff('/admin/ownership')
  const admin = createAdminClient()

  const [queueResult, authoritiesResult, departmentsResult, resolvedResult] = await Promise.all([
    admin
      .from('ownership_verification_queue')
      .select(
        'id, reason, created_at, candidate_segment_id, report:road_reports(id, complaint_id, category, severity, status, address, landmark, latitude, longitude), segment:road_segments(name, road_code)',
      )
      .eq('status', 'open')
      .order('created_at', { ascending: true })
      .limit(50),
    admin.from('authorities').select('id, name, code').eq('is_active', true).order('name'),
    admin.from('departments').select('id, authority_id, name').eq('is_active', true).order('name'),
    admin
      .from('ownership_verification_queue')
      .select('id, resolved_at, resolution_note')
      .eq('status', 'resolved')
      .order('resolved_at', { ascending: false })
      .limit(5),
  ])

  const queue = (queueResult.data ?? []) as unknown as QueueRow[]
  const authorities = (authoritiesResult.data ?? []) as { id: string; name: string; code: string }[]
  const departments = (departmentsResult.data ?? []) as { id: string; authority_id: string; name: string }[]
  const recent = (resolvedResult.data ?? []) as { id: string; resolved_at: string | null; resolution_note: string | null }[]

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Smart routing"
        title="Ownership verification queue"
        description="Coordinates alone never decide a department. Reports whose road segment is missing, shared or unverified wait here until a person confirms the owner using official ownership records."
      />

      {queue.length === 0 ? (
        <EmptyState
          icon={MapPinned}
          title="No complaints waiting for ownership verification"
          description="New reports route automatically when they match a road segment with a verified ownership record. Anything ambiguous lands here."
        />
      ) : (
        <div className="space-y-4">
          {queue.map((item) => (
            <SectionCard
              key={item.id}
              title={item.report ? `${item.report.complaint_id} · ${CATEGORY_LABELS[item.report.category]}` : 'Complaint'}
              description={`Queued ${formatDateTime(item.created_at)} — ${item.reason}`}
              actions={
                item.report ? (
                  <Link
                    href={`/admin/complaints/${item.report.id}`}
                    className="text-xs font-semibold text-brand hover:underline"
                  >
                    Open complaint
                  </Link>
                ) : null
              }
            >
              {item.report && (
                <div className="mb-4 grid gap-2 text-sm text-muted-foreground sm:grid-cols-3">
                  <p>
                    <span className="font-medium text-foreground">Location:</span>{' '}
                    {item.report.address || item.report.landmark || 'Recorded coordinates'}
                  </p>
                  <p>
                    <span className="font-medium text-foreground">Coordinates:</span>{' '}
                    {item.report.latitude.toFixed(5)}, {item.report.longitude.toFixed(5)}
                  </p>
                  <p>
                    <span className="font-medium text-foreground">Nearest segment:</span>{' '}
                    {item.segment ? `${item.segment.name}${item.segment.road_code ? ` (${item.segment.road_code})` : ''}` : 'None matched'}
                  </p>
                </div>
              )}
              <OwnershipResolver
                queueId={item.id}
                authorities={authorities}
                departments={departments}
                candidateSegment={item.segment ? item.segment.name : null}
              />
            </SectionCard>
          ))}
        </div>
      )}

      {recent.length > 0 && (
        <SectionCard title="Recently resolved" bodyClassName="px-5 py-3">
          <ul className="divide-y divide-border text-sm">
            {recent.map((item) => (
              <li key={item.id} className="flex flex-wrap items-baseline justify-between gap-2 py-2">
                <span className="text-foreground">{item.resolution_note || 'Resolved'}</span>
                <span className="text-xs text-muted-foreground">{formatDateTime(item.resolved_at)}</span>
              </li>
            ))}
          </ul>
        </SectionCard>
      )}
    </div>
  )
}
