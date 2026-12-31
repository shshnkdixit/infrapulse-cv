import type { Metadata } from 'next'
import Link from 'next/link'
import { ScrollText } from 'lucide-react'
import { EmptyState, PageHeader } from '@/components/layout-kit'
import { requireAdmin } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { ROLE_LABELS, formatDateTime, type Role } from '@/lib/domain'
import { cn } from '@/lib/utils'

export const metadata: Metadata = {
  title: 'Audit log',
  description: 'Every privileged action taken on road damage complaints.',
}

const PAGE_SIZE = 40

type AuditRow = {
  id: string
  actor_id: string | null
  actor_role: string | null
  action: string
  entity_type: string
  entity_id: string | null
  metadata: Record<string, unknown> | null
  created_at: string
  report: { complaint_id: string } | null
}

function formatMeta(metadata: Record<string, unknown> | null) {
  if (!metadata) return '—'
  const entries = Object.entries(metadata).filter(([, value]) => value !== null && value !== undefined)
  if (entries.length === 0) return '—'
  return entries
    .map(([key, value]) => `${key}: ${typeof value === 'object' ? JSON.stringify(value) : String(value)}`)
    .join(' · ')
}

export default async function AdminAuditPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>
}) {
  await requireAdmin('/admin/audit')
  const { page: rawPage } = await searchParams
  const page = Math.max(1, Number.isFinite(Number(rawPage)) ? Number(rawPage) : 1)
  const from = (page - 1) * PAGE_SIZE
  const to = from + PAGE_SIZE - 1

  const admin = createAdminClient()
  const { data, count } = await admin
    .from('audit_logs')
    .select(
      'id, actor_id, actor_role, action, entity_type, entity_id, metadata, created_at, report:road_reports(complaint_id)',
      { count: 'exact' },
    )
    .order('created_at', { ascending: false })
    .range(from, to)

  const rows = (data ?? []) as unknown as AuditRow[]

  const actorIds = Array.from(new Set(rows.map((row) => row.actor_id).filter(Boolean))) as string[]
  const actorNames = new Map<string, string>()
  if (actorIds.length > 0) {
    const { data: actors } = await admin.from('user_profiles').select('id, full_name').in('id', actorIds)
    for (const actor of (actors ?? []) as { id: string; full_name: string | null }[]) {
      if (actor.full_name) actorNames.set(actor.id, actor.full_name)
    }
  }
  const total = count ?? 0
  const hasNext = from + rows.length < total
  const hasPrev = page > 1

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Accountability"
        title="Audit log"
        description="An append-only record of who changed what: report reviews, assignments, role changes and authority toggles."
      />

      {rows.length === 0 ? (
        <EmptyState
          icon={ScrollText}
          title="No recorded activity yet"
          description="Actions such as verifying a complaint, assigning an authority or changing a role will appear here."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card shadow-[0_1px_2px_rgba(16,27,45,0.04)]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead>
                <tr className="border-b border-border text-[11px] tracking-wide text-muted-foreground uppercase">
                  <th scope="col" className="px-4 py-3 font-medium">
                    When
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Who
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Action
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Complaint
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Details
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((row) => (
                  <tr key={row.id} className="align-top">
                    <td className="px-4 py-3 text-xs whitespace-nowrap text-muted-foreground">
                      {formatDateTime(row.created_at)}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-foreground">
                        {(row.actor_id && actorNames.get(row.actor_id)) || 'System'}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {row.actor_role
                          ? (ROLE_LABELS[row.actor_role as Role] ?? row.actor_role.replace(/_/g, ' '))
                          : '—'}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-[11px] font-semibold text-foreground">
                        {row.action}
                      </span>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {row.entity_type.replace(/_/g, ' ')}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {row.report?.complaint_id && row.entity_type === 'road_report' && row.entity_id ? (
                        <Link
                          href={`/admin/complaints/${row.entity_id}`}
                          className="font-mono font-semibold text-brand hover:underline"
                        >
                          {row.report.complaint_id}
                        </Link>
                      ) : row.report?.complaint_id ? (
                        <span className="font-mono font-semibold text-muted-foreground">
                          {row.report.complaint_id}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="max-w-md px-4 py-3 text-xs leading-relaxed break-words text-muted-foreground">
                      {formatMeta(row.metadata)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {(hasPrev || hasNext) && (
        <nav aria-label="Audit log pages" className="flex items-center justify-between gap-3 text-sm">
          {hasPrev ? (
            <Link
              href={page === 2 ? '/admin/audit' : `/admin/audit?page=${page - 1}`}
              className="font-semibold text-brand hover:underline"
            >
              ← Newer entries
            </Link>
          ) : (
            <span />
          )}
          <span className="text-xs text-muted-foreground">
            Page {page} · {total} entries
          </span>
          {hasNext ? (
            <Link href={`/admin/audit?page=${page + 1}`} className="font-semibold text-brand hover:underline">
              Older entries →
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  )
}
