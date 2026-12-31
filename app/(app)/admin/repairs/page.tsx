import type { Metadata } from 'next'
import Link from 'next/link'
import { HardHat } from 'lucide-react'
import { EmptyState, PageHeader, SectionCard } from '@/components/layout-kit'
import {
  ComparisonReviewButtons,
  ContractorAdminForms,
  LinkContractorForm,
  RepairTaskForm,
  SubmissionPackageButton,
} from '@/components/admin/ops-controls'
import { requireStaff } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { CATEGORY_LABELS, formatDateTime, type Category } from '@/lib/domain'

export const metadata: Metadata = {
  title: 'Repairs & contractors',
  description: 'Assign contractors, track repair tasks and review before/after evidence.',
}

const TASK_STATUS_TONES: Record<string, string> = {
  planned: 'bg-muted text-muted-foreground',
  accepted: 'bg-brand/10 text-brand',
  in_progress: 'bg-teal/10 text-teal',
  completed: 'bg-success/10 text-success',
  cancelled: 'bg-critical/10 text-critical',
}

export default async function RepairsPage() {
  await requireStaff('/admin/repairs')
  const admin = createAdminClient()

  const [tasksResult, contractorsResult, reportsResult, comparisonsResult, routedResult] = await Promise.all([
    admin
      .from('repair_tasks')
      .select(
        'id, title, status, priority, due_at, cost_estimate, created_at, report_id, report:road_reports(complaint_id, address, status), contractor:contractors(company_name)',
      )
      .order('created_at', { ascending: false })
      .limit(60),
    admin.from('contractors').select('id, company_name, user_id, contact_person, phone, email').order('company_name'),
    admin
      .from('road_reports')
      .select('id, complaint_id, category, address, status')
      .not('status', 'in', '("resolved","rejected","duplicate")')
      .order('reported_at', { ascending: false })
      .limit(80),
    admin
      .from('repair_comparisons')
      .select('id, status, created_at, report:road_reports(complaint_id), task:repair_tasks(title)')
      .eq('status', 'pending_review')
      .order('created_at', { ascending: false })
      .limit(20),
    admin
      .from('road_reports')
      .select('id, complaint_id, address, authority:authorities(code)')
      .not('authority_id', 'is', null)
      .in('status', ['verified', 'authority_assigned', 'in_progress', 'escalated', 'reopened', 'on_hold'])
      .order('reported_at', { ascending: false })
      .limit(20),
  ])

  const tasks = (tasksResult.data ?? []) as unknown as {
    id: string
    title: string
    status: string
    priority: string
    due_at: string | null
    report_id: string
    report: { complaint_id: string; address: string | null; status: string } | null
    contractor: { company_name: string } | null
  }[]
  const contractors = (contractorsResult.data ?? []) as { id: string; company_name: string; user_id: string | null; contact_person: string | null; email: string | null }[]
  const reports = (reportsResult.data ?? []) as { id: string; complaint_id: string; category: Category; address: string | null }[]
  const comparisons = (comparisonsResult.data ?? []) as unknown as {
    id: string
    created_at: string
    report: { complaint_id: string } | null
    task: { title: string } | null
  }[]
  const routed = (routedResult.data ?? []) as unknown as {
    id: string
    complaint_id: string
    address: string | null
    authority: { code: string } | null
  }[]

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Repair management"
        title="Repair tasks & contractors"
        description="Assign complaints to departments and contractors, set deadlines, and collect before/after evidence. A repair is only closed after the reporter confirms it."
      />

      <SectionCard title="Create repair task" description="Tasks appear on the contractor's dashboard and notify the reporter.">
        <RepairTaskForm
          reports={reports.map((report) => ({
            id: report.id,
            label: `${report.complaint_id} · ${CATEGORY_LABELS[report.category]} · ${report.address || 'location recorded'}`,
          }))}
          contractors={contractors}
        />
      </SectionCard>

      <div className="grid gap-5 lg:grid-cols-2">
        <SectionCard title="Contractor directory" description="Add a contractor, then link it to a registered user account with the contractor role.">
          <div className="space-y-4">
            <ContractorAdminForms />
            <div className="border-t border-border pt-3">
              <p className="mb-2 text-xs font-medium text-muted-foreground">Link a login to a contractor record</p>
              <LinkContractorForm contractors={contractors} />
            </div>
            <ul className="divide-y divide-border text-sm">
              {contractors.map((contractor) => (
                <li key={contractor.id} className="flex flex-wrap items-baseline justify-between gap-2 py-2">
                  <span className="text-foreground">{contractor.company_name}</span>
                  <span className="text-xs text-muted-foreground">
                    {contractor.user_id ? 'Linked to login' : contractor.email ? `Email ${contractor.email} (not linked)` : 'No contact'}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </SectionCard>

        <SectionCard title="Before/after comparisons awaiting review" description="Uploads are compared by a reviewer. No automatic verdict is treated as proof of repair.">
          {comparisons.length === 0 ? (
            <p className="text-sm text-muted-foreground">No comparisons waiting for review.</p>
          ) : (
            <ul className="space-y-3 text-sm">
              {comparisons.map((comparison) => (
                <li key={comparison.id} className="space-y-2 rounded-lg border border-border p-3">
                  <p className="font-medium text-foreground">
                    {comparison.report?.complaint_id} · {comparison.task?.title ?? 'Repair task'}
                  </p>
                  <p className="text-xs text-muted-foreground">Submitted {formatDateTime(comparison.created_at)}</p>
                  <ComparisonReviewButtons comparisonId={comparison.id} />
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>

      <SectionCard title="Repair tasks" bodyClassName="px-0 py-0">
        {tasks.length === 0 ? (
          <EmptyState
            icon={HardHat}
            title="No repair tasks yet"
            description="Create the first task above once a complaint is verified and routed."
            className="m-4 border-0"
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="border-b border-border text-xs tracking-wide text-muted-foreground uppercase">
                <tr>
                  <th className="px-5 py-3 font-medium">Task</th>
                  <th className="px-5 py-3 font-medium">Complaint</th>
                  <th className="px-5 py-3 font-medium">Contractor</th>
                  <th className="px-5 py-3 font-medium">Priority</th>
                  <th className="px-5 py-3 font-medium">Deadline</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {tasks.map((task) => (
                  <tr key={task.id}>
                    <td className="px-5 py-3 font-medium text-foreground">{task.title}</td>
                    <td className="px-5 py-3">
                      {task.report ? (
                        <Link href={`/admin/complaints/${task.report_id}`} className="text-brand hover:underline">
                          {task.report.complaint_id}
                        </Link>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-5 py-3 text-muted-foreground">{task.contractor?.company_name ?? 'Unassigned'}</td>
                    <td className="px-5 py-3 capitalize text-muted-foreground">{task.priority}</td>
                    <td className="px-5 py-3 text-muted-foreground">{task.due_at ? formatDateTime(task.due_at) : '—'}</td>
                    <td className="px-5 py-3">
                      <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium capitalize ${TASK_STATUS_TONES[task.status] ?? 'bg-muted text-muted-foreground'}`}>
                        {task.status.replace('_', ' ')}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>

      <SectionCard
        title="Authority submission packages"
        description="InfraPulse has no official government API integration. Generate a structured package to submit manually through the authority's own channel; InfraPulse IDs are not official complaint numbers."
      >
        {routed.length === 0 ? (
          <p className="text-sm text-muted-foreground">Route a complaint to an authority first.</p>
        ) : (
          <ul className="divide-y divide-border text-sm">
            {routed.map((report) => (
              <li key={report.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <span className="text-foreground">
                  {report.complaint_id} · {report.authority?.code ?? 'Unrouted'} · {report.address || 'Location recorded'}
                </span>
                <SubmissionPackageButton reportId={report.id} />
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </div>
  )
}
