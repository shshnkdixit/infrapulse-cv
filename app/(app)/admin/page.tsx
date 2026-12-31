import type { Metadata } from 'next'
import Link from 'next/link'
import { AlertTriangle, ArrowRight, CheckCircle2, ClipboardCheck, Clock, Inbox } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { EmptyState, PageHeader, SectionCard, StatCard } from '@/components/layout-kit'
import { StatusBadge, SeverityBadge } from '@/components/status-badge'
import { requireStaff } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import {
  CATEGORY_LABELS,
  formatDateTime,
  timeAgo,
  type Category,
  type ReportStatus,
  type Severity,
} from '@/lib/domain'

export const metadata: Metadata = {
  title: 'Authority desk',
  description: 'Review, assign and track road damage complaints across Kanpur.',
}

const OPEN_EXCLUDED: ReportStatus[] = ['resolved', 'rejected', 'duplicate']

type QueueRow = {
  id: string
  complaint_id: string
  category: Category
  severity: Severity
  status: ReportStatus
  address: string | null
  reported_at: string
}

type AuditRow = {
  id: string
  actor_id: string | null
  action: string
  entity_type: string
  created_at: string
}

export default async function AdminOverviewPage() {
  await requireStaff('/admin')
  const admin = createAdminClient()

  const [
    pendingCount,
    confirmCount,
    criticalCount,
    resolvedCount,
    openCount,
    queueResult,
    auditResult,
  ] = await Promise.all([
    admin
      .from('road_reports')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'pending_review'),
    admin
      .from('road_reports')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'awaiting_confirmation'),
    admin
      .from('road_reports')
      .select('id', { count: 'exact', head: true })
      .eq('severity', 'critical')
      .not('status', 'in', `(${OPEN_EXCLUDED.join(',')})`),
    admin
      .from('road_reports')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'resolved'),
    admin
      .from('road_reports')
      .select('id', { count: 'exact', head: true })
      .not('status', 'in', `(${OPEN_EXCLUDED.join(',')})`),
    admin
      .from('road_reports')
      .select('id, complaint_id, category, severity, status, address, reported_at')
      .in('status', ['submitted', 'ai_verification', 'pending_review'])
      .order('reported_at', { ascending: true })
      .limit(6),
    admin
      .from('audit_logs')
      .select('id, actor_id, action, entity_type, created_at')
      .order('created_at', { ascending: false })
      .limit(6),
  ])

  const queue = (queueResult.data ?? []) as unknown as QueueRow[]
  const audit = (auditResult.data ?? []) as unknown as AuditRow[]

  const actorIds = Array.from(new Set(audit.map((row) => row.actor_id).filter(Boolean))) as string[]
  const actorNames = new Map<string, string>()
  if (actorIds.length > 0) {
    const { data: actors } = await admin.from('user_profiles').select('id, full_name').in('id', actorIds)
    for (const actor of (actors ?? []) as { id: string; full_name: string | null }[]) {
      if (actor.full_name) actorNames.set(actor.id, actor.full_name)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Authority desk"
        title="Operations overview"
        description="What needs a decision right now, how the repair pipeline is moving, and who changed what."
        actions={
          <Button asChild className="h-10 rounded-lg px-4 text-sm font-semibold">
            <Link href="/admin/complaints?view=review">
              Open review queue
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Awaiting review"
          value={pendingCount.count ?? 0}
          hint="Reports screened by AI and waiting for a human decision."
          icon={ClipboardCheck}
          tone="brand"
        />
        <StatCard
          label="Open complaints"
          value={openCount.count ?? 0}
          hint="Every complaint that is not yet resolved, rejected or marked duplicate."
          icon={Clock}
          tone="warning"
        />
        <StatCard
          label="Critical & open"
          value={criticalCount.count ?? 0}
          hint="Critical hazards still needing action from an authority."
          icon={AlertTriangle}
          tone="critical"
        />
        <StatCard
          label="Resolved"
          value={resolvedCount.count ?? 0}
          hint="Repairs confirmed and closed."
          icon={CheckCircle2}
          tone="teal"
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        <SectionCard
          title="Oldest reports waiting on a reviewer"
          description="First in, first reviewed. Open a complaint to verify, reject or assign it."
          bodyClassName="px-0 py-0"
          actions={
            <Button asChild variant="outline" className="h-9 rounded-lg px-3 text-xs font-semibold">
              <Link href="/admin/complaints">Full queue</Link>
            </Button>
          }
        >
          {queue.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={Inbox}
                title="Review queue is clear"
                description="New reports will land here as soon as citizens submit them."
              />
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {queue.map((row) => (
                <li key={row.id}>
                  <Link
                    href={`/admin/complaints/${row.id}`}
                    className="flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-muted/40"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="tabular font-mono text-[11px] font-semibold text-muted-foreground">
                          {row.complaint_id}
                        </span>
                        <StatusBadge status={row.status} />
                        <SeverityBadge severity={row.severity} />
                      </div>
                      <p className="mt-1 truncate text-sm font-medium text-foreground">
                        {CATEGORY_LABELS[row.category]}
                        <span className="font-normal text-muted-foreground">
                          {' · '}
                          {row.address || 'Location recorded'}
                        </span>
                      </p>
                    </div>
                    <span className="hidden shrink-0 text-xs text-muted-foreground sm:block">
                      {timeAgo(row.reported_at)}
                    </span>
                    <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard
          title="Recent activity"
          description="Latest entries from the audit trail."
          actions={
            <Button asChild variant="outline" className="h-9 rounded-lg px-3 text-xs font-semibold">
              <Link href="/admin/audit">Audit log</Link>
            </Button>
          }
        >
          {audit.length === 0 ? (
            <p className="text-sm text-muted-foreground">No recorded activity yet.</p>
          ) : (
            <ul className="space-y-3.5">
              {audit.map((row) => (
                <li key={row.id} className="flex items-start gap-3 text-sm">
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-brand" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <p className="text-foreground">
                      <span className="font-medium">
                        {(row.actor_id && actorNames.get(row.actor_id)) || 'System'}
                      </span>{' '}
                      <span className="text-muted-foreground">·</span>{' '}
                      <span className="font-mono text-xs text-muted-foreground">{row.action}</span>
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground" title={formatDateTime(row.created_at)}>
                      {timeAgo(row.created_at)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>

      <SectionCard
        title="Awaiting citizen confirmation"
        description={
          confirmCount.count
            ? `${confirmCount.count} complaint(s) are marked repair completed and are waiting on the reporter to confirm or dispute the fix.`
            : 'No complaints are waiting on citizen confirmation.'
        }
      >
        <p className="text-sm leading-relaxed text-muted-foreground">
          Disputed repairs are reopened automatically and return to the review queue with the citizen&apos;s
          note attached.
        </p>
      </SectionCard>
    </div>
  )
}
