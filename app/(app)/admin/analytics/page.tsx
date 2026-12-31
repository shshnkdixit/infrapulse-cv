import type { Metadata } from 'next'
import { Activity, AlertTriangle, Clock3, Gauge, RadioTower, RotateCcw } from 'lucide-react'
import { PageHeader, SectionCard, StatCard } from '@/components/layout-kit'
import { RunSlaButton } from '@/components/admin/ops-controls'
import { requireStaff } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { CATEGORY_LABELS, formatHours, isAdminRole, type Category } from '@/lib/domain'

export const metadata: Metadata = {
  title: 'Analytics & risk scoring',
  description: 'Repeat locations, department response times, reopen rate, sensor patterns and authenticity review trends.',
}

const OPEN_STATUSES = new Set([
  'submitted',
  'ai_verification',
  'pending_review',
  'verified',
  'authority_assigned',
  'in_progress',
  'reopened',
  'on_hold',
  'escalated',
])

type ReportRow = {
  id: string
  complaint_id: string
  category: Category
  severity: 'low' | 'medium' | 'high' | 'critical'
  status: string
  priority: string
  authority: { name: string } | null
  reported_at: string
  resolved_at: string | null
  latitude: number
  longitude: number
  address: string | null
  source: string
  is_suspicious: boolean
  review_status: string
}

function hoursBetween(from: string, to: string | null) {
  if (!to) return null
  return (new Date(to).getTime() - new Date(from).getTime()) / 3_600_000
}

export default async function AnalyticsPage() {
  const session = await requireStaff('/admin/analytics')
  const canRunSla = isAdminRole(session.profile.role)
  const admin = createAdminClient()

  const [reportsResult, scoresResult, sensorResult, policyResult, escalationResult] = await Promise.all([
    admin
      .from('road_reports')
      .select(
        'id, complaint_id, category, severity, status, priority, authority:authorities(name), reported_at, resolved_at, latitude, longitude, address, source, is_suspicious, review_status',
      )
      .order('reported_at', { ascending: false })
      .limit(5000),
    admin.from('image_verification_results').select('suspicion_score'),
    admin.from('sensor_events').select('classification, verification_status'),
    admin.from('sla_policies').select('severity, ack_hours, resolve_hours, escalate_to_role').eq('is_active', true),
    admin.from('escalations').select('level'),
  ])

  const reports = (reportsResult.data ?? []) as unknown as ReportRow[]
  const scores = ((scoresResult.data ?? []) as { suspicion_score: number | null }[])
    .map((row) => row.suspicion_score)
    .filter((value): value is number => typeof value === 'number')
  const sensorEvents = (sensorResult.data ?? []) as { classification: string; verification_status: string }[]
  const policies = (policyResult.data ?? []) as { severity: string; ack_hours: number; resolve_hours: number; escalate_to_role: string }[]
  const escalations = (escalationResult.data ?? []) as { level: number }[]

  const open = reports.filter((report) => OPEN_STATUSES.has(report.status))
  const resolved = reports.filter((report) => report.status === 'resolved')
  const resolutionHours = resolved
    .map((report) => hoursBetween(report.reported_at, report.resolved_at))
    .filter((value): value is number => value !== null)
  const avgResolution = resolutionHours.length
    ? resolutionHours.reduce((sum, value) => sum + value, 0) / resolutionHours.length
    : null
  const reopened = reports.filter((report) => report.status === 'reopened').length
  const suspicious = reports.filter((report) => report.is_suspicious || report.review_status === 'needs_review').length
  const avgSuspicion = scores.length ? scores.reduce((sum, value) => sum + value, 0) / scores.length : null

  // SLA overdue: open complaints past their severity's resolve window.
  const resolveWindow = new Map(policies.map((policy) => [policy.severity, policy.resolve_hours]))
  const overdue = open.filter((report) => {
    const window = resolveWindow.get(report.severity)
    if (!window) return false
    return new Date(report.reported_at).getTime() + window * 3_600_000 < Date.now()
  })

  // Department performance.
  const departmentStats = new Map<string, { total: number; resolved: number; hours: number[]; open: number; overdue: number }>()
  for (const report of reports) {
    const name = report.authority?.name ?? 'Unrouted'
    const entry = departmentStats.get(name) ?? { total: 0, resolved: 0, hours: [], open: 0, overdue: 0 }
    entry.total += 1
    if (report.status === 'resolved') {
      entry.resolved += 1
      const hours = hoursBetween(report.reported_at, report.resolved_at)
      if (hours !== null) entry.hours.push(hours)
    }
    if (OPEN_STATUSES.has(report.status)) entry.open += 1
    if (overdue.some((item) => item.id === report.id)) entry.overdue += 1
    departmentStats.set(name, entry)
  }
  const departments = Array.from(departmentStats.entries())
    .map(([name, stats]) => ({
      name,
      total: stats.total,
      resolved: stats.resolved,
      open: stats.open,
      overdue: stats.overdue,
      avgHours: stats.hours.length ? stats.hours.reduce((sum, value) => sum + value, 0) / stats.hours.length : null,
    }))
    .sort((a, b) => b.total - a.total)

  // Repeat-damage hotspots, bucketed to ~100 m cells.
  const hotspots = new Map<string, { label: string; count: number; categories: Set<string>; high: number }>()
  for (const report of reports) {
    const key = `${report.latitude.toFixed(3)},${report.longitude.toFixed(3)}`
    const entry = hotspots.get(key) ?? {
      label: report.address?.trim() || `Near ${report.latitude.toFixed(3)}, ${report.longitude.toFixed(3)}`,
      count: 0,
      categories: new Set<string>(),
      high: 0,
    }
    entry.count += 1
    entry.categories.add(report.category)
    if (report.severity === 'high' || report.severity === 'critical') entry.high += 1
    hotspots.set(key, entry)
  }
  const topHotspots = Array.from(hotspots.values())
    .filter((entry) => entry.count > 1 || entry.high > 0)
    .sort((a, b) => b.count - a.count || b.high - a.high)
    .slice(0, 8)

  const sensorByStatus = sensorEvents.reduce<Record<string, number>>((acc, event) => {
    acc[event.verification_status] = (acc[event.verification_status] ?? 0) + 1
    return acc
  }, {})
  const sensorByClass = sensorEvents.reduce<Record<string, number>>((acc, event) => {
    acc[event.classification] = (acc[event.classification] ?? 0) + 1
    return acc
  }, {})
  const categoryCounts = reports.reduce<Record<string, number>>((acc, report) => {
    acc[report.category] = (acc[report.category] ?? 0) + 1
    return acc
  }, {})

  // Risk score: a configurable, explainable priority score for hot areas.
  const riskTone = (score: number) => (score >= 12 ? 'text-critical' : score >= 6 ? 'text-warning' : 'text-foreground')

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Analytics"
        title="Performance, hotspots & risk"
        description="Computed live from complaint, verification, escalation and sensor records. Priority scores are configurable heuristics — not a guarantee that a prediction is correct."
        actions={canRunSla ? <RunSlaButton /> : undefined}
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total complaints" value={reports.length} icon={Activity} tone="brand" />
        <StatCard label="Open now" value={open.length} hint={`${overdue.length} past their SLA window`} icon={Clock3} tone={overdue.length > 0 ? 'warning' : 'default'} />
        <StatCard label="Avg resolution" value={formatHours(avgResolution)} hint={`${resolved.length} resolved`} icon={Gauge} tone="teal" />
        <StatCard label="Reopened" value={reopened} hint={`${escalations.length} escalation${escalations.length === 1 ? '' : 's'} recorded`} icon={RotateCcw} tone={reopened > 0 ? 'warning' : 'default'} />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <SectionCard title="Department performance" description="Response and completion times per road-owning authority." bodyClassName="px-0 py-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead className="border-b border-border text-xs text-muted-foreground uppercase">
                <tr>
                  <th className="px-5 py-2.5 font-medium">Authority</th>
                  <th className="px-5 py-2.5 font-medium">Total</th>
                  <th className="px-5 py-2.5 font-medium">Resolved</th>
                  <th className="px-5 py-2.5 font-medium">Avg time</th>
                  <th className="px-5 py-2.5 font-medium">Overdue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {departments.map((dept) => (
                  <tr key={dept.name}>
                    <td className="px-5 py-2.5 font-medium text-foreground">{dept.name}</td>
                    <td className="tabular px-5 py-2.5 text-muted-foreground">{dept.total}</td>
                    <td className="tabular px-5 py-2.5 text-muted-foreground">{dept.resolved}</td>
                    <td className="px-5 py-2.5 text-muted-foreground">{formatHours(dept.avgHours)}</td>
                    <td className={`tabular px-5 py-2.5 ${dept.overdue > 0 ? 'font-semibold text-critical' : 'text-muted-foreground'}`}>{dept.overdue}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>

        <SectionCard title="High-risk road areas" description="Repeat locations weighted by volume and severity: score = reports + 2 × high/critical reports.">
          {topHotspots.length === 0 ? (
            <p className="text-sm text-muted-foreground">Not enough data yet — hotspots appear after reports cluster at the same spot.</p>
          ) : (
            <ul className="space-y-2.5 text-sm">
              {topHotspots.map((spot) => {
                const score = spot.count + 2 * spot.high
                return (
                  <li key={spot.label} className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-foreground">{spot.label}</p>
                      <p className="text-xs text-muted-foreground">
                        {spot.count} report{spot.count === 1 ? '' : 's'} · {spot.high} high/critical ·{' '}
                        {Array.from(spot.categories).map((category) => CATEGORY_LABELS[category as Category]).join(', ')}
                      </p>
                    </div>
                    <span className={`tabular shrink-0 font-heading text-lg font-semibold ${riskTone(score)}`}>{score}</span>
                  </li>
                )
              })}
            </ul>
          )}
        </SectionCard>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <SectionCard title="Authenticity review trends" description="How often complaints are flagged and how reviewers resolve them.">
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-xs text-muted-foreground uppercase">Flagged complaints</dt>
              <dd className="tabular mt-0.5 font-heading text-xl font-semibold text-foreground">{suspicious}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground uppercase">Avg suspicion score</dt>
              <dd className="tabular mt-0.5 font-heading text-xl font-semibold text-foreground">
                {avgSuspicion !== null ? `${Math.round(avgSuspicion)}/100` : '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground uppercase">Cleared by reviewer</dt>
              <dd className="tabular mt-0.5 font-heading text-xl font-semibold text-teal">
                {reports.filter((report) => report.review_status === 'cleared').length}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground uppercase">Still awaiting review</dt>
              <dd className="tabular mt-0.5 font-heading text-xl font-semibold text-warning">
                {reports.filter((report) => report.review_status === 'needs_review').length}
              </dd>
            </div>
          </dl>
          <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
            Risk scores are advisory. No complaint is rejected automatically from an AI detector, and uncertain evidence is always queued for a person.
          </p>
        </SectionCard>

        <SectionCard title="Drive Mode sensor patterns" description="Server-side verification outcomes for phone sensor events.">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <RadioTower className="size-4" aria-hidden="true" />
            {sensorEvents.length} event{sensorEvents.length === 1 ? '' : 's'} ingested
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {Object.entries(sensorByStatus).map(([status, count]) => (
              <span key={status} className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-foreground capitalize">
                {status.replace('_', ' ')}: {count}
              </span>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {Object.entries(sensorByClass).map(([cls, count]) => (
              <span key={cls} className="rounded-full bg-brand/10 px-2.5 py-1 text-xs font-medium text-brand capitalize">
                {cls.replace('_', ' ')}: {count}
              </span>
            ))}
          </div>
        </SectionCard>
      </div>

      <SectionCard title="SLA configuration & priority weights" description="Stored in sla_policies. The nightly cron route escalates complaints that miss these windows.">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] text-left text-sm">
            <thead className="border-b border-border text-xs text-muted-foreground uppercase">
              <tr>
                <th className="py-2.5 pr-4 font-medium">Severity</th>
                <th className="py-2.5 pr-4 font-medium">Acknowledge</th>
                <th className="py-2.5 pr-4 font-medium">Resolve</th>
                <th className="py-2.5 font-medium">Escalates to</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {policies.map((policy) => (
                <tr key={policy.severity}>
                  <td className="py-2.5 pr-4 font-medium text-foreground capitalize">{policy.severity}</td>
                  <td className="py-2.5 pr-4 text-muted-foreground">{policy.ack_hours} h</td>
                  <td className="py-2.5 pr-4 text-muted-foreground">{policy.resolve_hours} h</td>
                  <td className="py-2.5 text-muted-foreground">{policy.escalate_to_role.replace('_', ' ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
          {Object.entries(categoryCounts)
            .map(([category, count]) => `${CATEGORY_LABELS[category as Category] ?? category}: ${count}`)
            .join(' · ')}
        </p>
      </SectionCard>
    </div>
  )
}
