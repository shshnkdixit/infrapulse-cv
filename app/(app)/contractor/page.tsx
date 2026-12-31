import type { Metadata } from 'next'
import Link from 'next/link'
import { HardHat } from 'lucide-react'
import { EmptyState, PageHeader, SectionCard } from '@/components/layout-kit'
import { ContractorTaskActions, RepairEvidenceForm } from '@/components/admin/ops-controls'
import { getContractorProfile, requireContractor } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { CATEGORY_LABELS, formatDateTime, type Category } from '@/lib/domain'

export const metadata: Metadata = {
  title: 'Contractor dashboard',
  description: 'Assigned repair tasks, progress photos and completion submissions.',
}

const STATUS_LABELS: Record<string, string> = {
  planned: 'New — needs acceptance',
  accepted: 'Accepted — ready to start',
  in_progress: 'In progress',
  completed: 'Completed — awaiting confirmation',
  cancelled: 'Cancelled',
}

type TaskRow = {
  id: string
  title: string
  description: string | null
  status: string
  priority: string
  due_at: string | null
  started_at: string | null
  completed_at: string | null
  report_id: string
  report: {
    complaint_id: string
    category: Category
    address: string | null
    landmark: string | null
    severity: string
    status: string
  } | null
}

export default async function ContractorPage() {
  const session = await requireContractor('/contractor')
  const profile = await getContractorProfile(session)

  if (!profile) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Contractor" title="Contractor dashboard" />
        <EmptyState
          icon={HardHat}
          title="No contractor record linked to your account yet"
          description="Ask an administrator to add your company under Admin → Repairs and link it to your login email."
        />
      </div>
    )
  }

  const admin = createAdminClient()
  const { data: tasksData } = await admin
    .from('repair_tasks')
    .select(
      'id, title, description, status, priority, due_at, started_at, completed_at, report_id, report:road_reports(complaint_id, category, address, landmark, severity, status)',
    )
    .eq('contractor_id', profile.id)
    .order('created_at', { ascending: false })
    .limit(50)

  const tasks = (tasksData ?? []) as unknown as TaskRow[]
  const taskIds = tasks.map((task) => task.id)
  let evidence: { repair_task_id: string; phase: string; created_at: string }[] = []
  if (taskIds.length > 0) {
    const { data } = await admin
      .from('repair_evidence')
      .select('repair_task_id, phase, created_at')
      .in('repair_task_id', taskIds)
    evidence = (data ?? []) as { repair_task_id: string; phase: string; created_at: string }[]
  }

  const active = tasks.filter((task) => ['planned', 'accepted', 'in_progress'].includes(task.status))
  const done = tasks.filter((task) => task.status === 'completed')

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Contractor"
        title={profile.company_name}
        description="Accept assigned repairs, upload before/progress/after photos and submit completion. The reporter confirms the repair — silence is not treated as proof."
      />

      {tasks.length === 0 && (
        <EmptyState
          icon={HardHat}
          title="No repair tasks assigned to you yet"
          description="When an administrator assigns a complaint to your company, it will appear here with its location and deadline."
        />
      )}

      {active.length > 0 && (
        <div className="space-y-4">
          {active.map((task) => {
            const taskEvidence = evidence.filter((row) => row.repair_task_id === task.id)
            const hasBefore = taskEvidence.some((row) => row.phase === 'before')
            const hasAfter = taskEvidence.some((row) => row.phase === 'after')
            return (
              <SectionCard
                key={task.id}
                title={task.title}
                description={`${STATUS_LABELS[task.status] ?? task.status} · Priority ${task.priority}${task.due_at ? ` · Due ${formatDateTime(task.due_at)}` : ''}`}
                actions={
                  task.report ? (
                    <Link href={`/complaints/${task.report_id}`} className="text-xs font-semibold text-brand hover:underline">
                      {task.report.complaint_id}
                    </Link>
                  ) : null
                }
              >
                <div className="space-y-4">
                  {task.description && <p className="text-sm leading-relaxed text-muted-foreground">{task.description}</p>}
                  {task.report && (
                    <div className="grid gap-2 text-sm text-muted-foreground sm:grid-cols-3">
                      <p>
                        <span className="font-medium text-foreground">Damage:</span> {CATEGORY_LABELS[task.report.category]} ({task.report.severity})
                      </p>
                      <p>
                        <span className="font-medium text-foreground">Location:</span> {task.report.address || task.report.landmark || 'Recorded coordinates'}
                      </p>
                      <p>
                        <span className="font-medium text-foreground">Photos uploaded:</span>{' '}
                        {taskEvidence.length === 0
                          ? 'None'
                          : taskEvidence.map((row) => row.phase).filter((phase, index, list) => list.indexOf(phase) === index).join(', ')}
                      </p>
                    </div>
                  )}
                  <RepairEvidenceForm taskId={task.id} />
                  {task.status === 'in_progress' && (!hasBefore || !hasAfter) && (
                    <p className="text-xs text-muted-foreground">
                      Upload both a before-repair photo and an after-repair photo to enable completion.
                    </p>
                  )}
                  <div className="border-t border-border pt-3">
                    <ContractorTaskActions taskId={task.id} status={task.status} />
                  </div>
                </div>
              </SectionCard>
            )
          })}
        </div>
      )}

      {done.length > 0 && (
        <SectionCard title="Completed tasks" bodyClassName="px-5 py-3">
          <ul className="divide-y divide-border text-sm">
            {done.map((task) => (
              <li key={task.id} className="flex flex-wrap items-baseline justify-between gap-2 py-2">
                <span className="text-foreground">
                  {task.title} {task.report ? `· ${task.report.complaint_id}` : ''}
                </span>
                <span className="text-xs text-muted-foreground">
                  Completed {formatDateTime(task.completed_at)} · {task.report?.status.replace(/_/g, ' ') ?? '—'}
                </span>
              </li>
            ))}
          </ul>
        </SectionCard>
      )}
    </div>
  )
}
