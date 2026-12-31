'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { LoaderCircle } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import type { FormState } from '@/lib/forms'
import {
  acceptRepairTaskAction,
  clearSuspicionAction,
  completeRepairTaskAction,
  createContractorAction,
  createRepairTaskAction,
  generateSubmissionPackageAction,
  linkContractorUserAction,
  promoteSensorEventsAction,
  resolveOwnershipAction,
  reviewComparisonAction,
  runSlaEscalationAction,
  startRepairTaskAction,
  uploadRepairEvidenceAction,
} from '@/lib/actions/ops'

const selectClass =
  'h-10 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/25 focus-visible:outline-none'

function useAction() {
  const [pending, startTransition] = useTransition()
  const router = useRouter()
  const run = (fn: () => Promise<FormState>, onDone?: () => void) => {
    startTransition(async () => {
      const result = await fn()
      if (result.status === 'success') {
        toast.success(result.message ?? 'Saved.')
        onDone?.()
        router.refresh()
      } else {
        toast.error(result.message ?? 'Something went wrong.')
      }
    })
  }
  return { pending, run }
}

export function PromoteSensorsButton() {
  const { pending, run } = useAction()
  return (
    <Button onClick={() => run(() => promoteSensorEventsAction())} disabled={pending} className="h-9 rounded-lg text-sm">
      {pending && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
      Promote corroborated events
    </Button>
  )
}

export function RunSlaButton() {
  const { pending, run } = useAction()
  return (
    <Button onClick={() => run(() => runSlaEscalationAction())} disabled={pending} variant="outline" className="h-9 rounded-lg text-sm">
      {pending && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
      Run SLA check
    </Button>
  )
}

export function SubmissionPackageButton({ reportId }: { reportId: string }) {
  const { pending, run } = useAction()
  return (
    <Button
      size="sm"
      variant="outline"
      onClick={() => run(() => generateSubmissionPackageAction(reportId))}
      disabled={pending}
      className="h-8 rounded-lg text-xs"
    >
      {pending ? 'Generating…' : 'Generate submission package'}
    </Button>
  )
}

export function ClearSuspicionButton({ reportId }: { reportId: string }) {
  const { pending, run } = useAction()
  return (
    <Button
      size="sm"
      variant="outline"
      onClick={() => run(() => clearSuspicionAction(reportId))}
      disabled={pending}
      className="h-8 rounded-lg text-xs"
    >
      {pending ? 'Saving…' : 'Clear for normal handling'}
    </Button>
  )
}

export function ComparisonReviewButtons({ comparisonId }: { comparisonId: string }) {
  const { pending, run } = useAction()
  const act = (verdict: 'verified' | 'inconclusive' | 'failed') =>
    run(() => reviewComparisonAction({ comparisonId, verdict }))
  return (
    <div className="flex flex-wrap gap-1.5">
      <Button size="sm" onClick={() => act('verified')} disabled={pending} className="h-8 rounded-lg text-xs">
        Repair verified
      </Button>
      <Button size="sm" variant="outline" onClick={() => act('inconclusive')} disabled={pending} className="h-8 rounded-lg text-xs">
        Inconclusive
      </Button>
      <Button size="sm" variant="outline" onClick={() => act('failed')} disabled={pending} className="h-8 rounded-lg text-xs">
        Repair not visible
      </Button>
    </div>
  )
}

export function OwnershipResolver({
  queueId,
  authorities,
  departments,
  candidateSegment,
}: {
  queueId: string
  authorities: { id: string; name: string; code: string }[]
  departments: { id: string; authority_id: string; name: string }[]
  candidateSegment: string | null
}) {
  const { pending, run } = useAction()
  const [authorityId, setAuthorityId] = useState('')
  const [departmentId, setDepartmentId] = useState('')
  const [confirmSegment, setConfirmSegment] = useState(false)
  const [note, setNote] = useState('')

  const filteredDepartments = departments.filter((dept) => dept.authority_id === authorityId)

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="space-y-1.5">
        <Label htmlFor={`authority-${queueId}`} className="text-xs text-muted-foreground">
          Road-owning authority
        </Label>
        <select
          id={`authority-${queueId}`}
          className={selectClass}
          value={authorityId}
          onChange={(event) => {
            setAuthorityId(event.target.value)
            setDepartmentId('')
          }}
        >
          <option value="">Choose authority</option>
          {authorities.map((authority) => (
            <option key={authority.id} value={authority.id}>
              {authority.name} ({authority.code})
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`department-${queueId}`} className="text-xs text-muted-foreground">
          Department (optional)
        </Label>
        <select
          id={`department-${queueId}`}
          className={selectClass}
          value={departmentId}
          onChange={(event) => setDepartmentId(event.target.value)}
          disabled={!authorityId}
        >
          <option value="">Unassigned</option>
          {filteredDepartments.map((dept) => (
            <option key={dept.id} value={dept.id}>
              {dept.name}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-1.5 sm:col-span-2">
        <Label htmlFor={`note-${queueId}`} className="text-xs text-muted-foreground">
          Verification note
        </Label>
        <Textarea
          id={`note-${queueId}`}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="Reference the register, notification or field check used to verify ownership."
          rows={2}
        />
      </div>
      {candidateSegment && (
        <label className="flex items-center gap-2 text-sm text-foreground sm:col-span-2">
          <input
            type="checkbox"
            checked={confirmSegment}
            onChange={(event) => setConfirmSegment(event.target.checked)}
            className="size-4 rounded border-border"
          />
          Also mark the nearest road segment record as ownership-verified
        </label>
      )}
      <div className="sm:col-span-2">
        <Button
          disabled={pending || !authorityId}
          onClick={() =>
            run(() =>
              resolveOwnershipAction({
                queueId,
                authorityId,
                departmentId: departmentId || null,
                confirmSegmentOwnership: confirmSegment,
                note,
              }),
            )
          }
          className="h-9 rounded-lg text-sm"
        >
          {pending && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
          Verify and route complaint
        </Button>
      </div>
    </div>
  )
}

export function RepairTaskForm({
  reports,
  contractors,
}: {
  reports: { id: string; label: string }[]
  contractors: { id: string; company_name: string }[]
}) {
  const { pending, run } = useAction()
  const [reportId, setReportId] = useState('')
  const [contractorId, setContractorId] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [priority, setPriority] = useState('normal')
  const [dueAt, setDueAt] = useState('')
  const [cost, setCost] = useState('')

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="space-y-1.5">
        <Label htmlFor="repair-report" className="text-xs text-muted-foreground">Complaint</Label>
        <select id="repair-report" className={selectClass} value={reportId} onChange={(e) => setReportId(e.target.value)}>
          <option value="">Choose complaint</option>
          {reports.map((report) => (
            <option key={report.id} value={report.id}>{report.label}</option>
          ))}
        </select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="repair-contractor" className="text-xs text-muted-foreground">Contractor</Label>
        <select id="repair-contractor" className={selectClass} value={contractorId} onChange={(e) => setContractorId(e.target.value)}>
          <option value="">Unassigned</option>
          {contractors.map((contractor) => (
            <option key={contractor.id} value={contractor.id}>{contractor.company_name}</option>
          ))}
        </select>
      </div>
      <div className="space-y-1.5 sm:col-span-2">
        <Label htmlFor="repair-title" className="text-xs text-muted-foreground">Task title</Label>
        <Input id="repair-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Patch pothole on The Mall Road" />
      </div>
      <div className="space-y-1.5 sm:col-span-2">
        <Label htmlFor="repair-desc" className="text-xs text-muted-foreground">Scope / instructions</Label>
        <Textarea id="repair-desc" value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="repair-priority" className="text-xs text-muted-foreground">Priority</Label>
        <select id="repair-priority" className={selectClass} value={priority} onChange={(e) => setPriority(e.target.value)}>
          <option value="low">Low</option>
          <option value="normal">Normal</option>
          <option value="high">High</option>
          <option value="urgent">Urgent</option>
        </select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="repair-due" className="text-xs text-muted-foreground">Deadline</Label>
        <Input id="repair-due" type="date" value={dueAt} onChange={(e) => setDueAt(e.target.value)} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="repair-cost" className="text-xs text-muted-foreground">Cost estimate (INR)</Label>
        <Input id="repair-cost" type="number" min="0" step="100" value={cost} onChange={(e) => setCost(e.target.value)} />
      </div>
      <div className="flex items-end sm:col-span-2">
        <Button
          disabled={pending || !reportId || title.trim().length < 3}
          onClick={() =>
            run(
              () =>
                createRepairTaskAction({
                  reportId,
                  contractorId: contractorId || null,
                  title,
                  description,
                  priority: priority as 'low' | 'normal' | 'high' | 'urgent',
                  dueAt: dueAt ? new Date(`${dueAt}T12:00:00+05:30`).toISOString() : null,
                  costEstimate: cost ? Number(cost) : null,
                }),
              () => {
                setTitle('')
                setDescription('')
                setCost('')
              },
            )
          }
          className="h-9 rounded-lg text-sm"
        >
          {pending && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
          Create repair task
        </Button>
      </div>
    </div>
  )
}

export function ContractorAdminForms() {
  const { pending, run } = useAction()
  const [companyName, setCompanyName] = useState('')
  const [contactPerson, setContactPerson] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [registrationNo, setRegistrationNo] = useState('')

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Input placeholder="Company name" aria-label="Company name" value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
      <Input placeholder="Contact person" aria-label="Contact person" value={contactPerson} onChange={(e) => setContactPerson(e.target.value)} />
      <Input placeholder="Phone" aria-label="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
      <Input placeholder="Email (used to link the login)" aria-label="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <Input placeholder="Registration number" aria-label="Registration number" value={registrationNo} onChange={(e) => setRegistrationNo(e.target.value)} />
      <div className="flex items-end">
        <Button
          variant="outline"
          disabled={pending || companyName.trim().length < 2}
          onClick={() =>
            run(
              () =>
                createContractorAction({
                  companyName,
                  contactPerson,
                  phone,
                  email,
                  registrationNo,
                }),
              () => {
                setCompanyName('')
                setContactPerson('')
                setPhone('')
                setEmail('')
                setRegistrationNo('')
              },
            )
          }
          className="h-9 rounded-lg text-sm"
        >
          {pending ? 'Saving…' : 'Add contractor'}
        </Button>
      </div>
    </div>
  )
}

export function LinkContractorForm({ contractors }: { contractors: { id: string; company_name: string }[] }) {
  const { pending, run } = useAction()
  const [contractorId, setContractorId] = useState('')
  const [userEmail, setUserEmail] = useState('')

  return (
    <div className="flex flex-wrap items-end gap-2">
      <select aria-label="Contractor" className={`${selectClass} max-w-64`} value={contractorId} onChange={(e) => setContractorId(e.target.value)}>
        <option value="">Choose contractor</option>
        {contractors.map((contractor) => (
          <option key={contractor.id} value={contractor.id}>{contractor.company_name}</option>
        ))}
      </select>
      <Input
        aria-label="User email"
        type="email"
        placeholder="Registered user email"
        className="max-w-64"
        value={userEmail}
        onChange={(e) => setUserEmail(e.target.value)}
      />
      <Button
        variant="outline"
        disabled={pending || !contractorId || !userEmail}
        onClick={() => run(() => linkContractorUserAction({ contractorId, userEmail }))}
        className="h-10 rounded-lg text-sm"
      >
        {pending ? 'Linking…' : 'Link user login'}
      </Button>
    </div>
  )
}

export function ContractorTaskActions({ taskId, status }: { taskId: string; status: string }) {
  const { pending, run } = useAction()
  const [note, setNote] = useState('')

  return (
    <div className="space-y-2">
      {status === 'planned' && (
        <Button size="sm" onClick={() => run(() => acceptRepairTaskAction(taskId))} disabled={pending} className="h-8 rounded-lg text-xs">
          {pending ? 'Working…' : 'Accept task'}
        </Button>
      )}
      {status === 'accepted' && (
        <Button size="sm" onClick={() => run(() => startRepairTaskAction(taskId))} disabled={pending} className="h-8 rounded-lg text-xs">
          {pending ? 'Working…' : 'Start work'}
        </Button>
      )}
      {status === 'in_progress' && (
        <div className="space-y-2">
          <Textarea
            aria-label="Completion note"
            placeholder="Completion note for the reporter and reviewer"
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <Button
            size="sm"
            onClick={() => run(() => completeRepairTaskAction({ taskId, note }))}
            disabled={pending}
            className="h-8 rounded-lg text-xs"
          >
            {pending ? 'Submitting…' : 'Submit completion'}
          </Button>
        </div>
      )}
      {status === 'completed' && (
        <p className="text-xs text-muted-foreground">Completed. Waiting for citizen confirmation.</p>
      )}
    </div>
  )
}

export function RepairEvidenceForm({ taskId }: { taskId: string }) {
  const { pending, run } = useAction()
  const [phase, setPhase] = useState('after')
  const [note, setNote] = useState('')
  const [fileKey, setFileKey] = useState(0)

  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        const formData = new FormData(event.currentTarget)
        run(() => uploadRepairEvidenceAction(formData), () => {
          setNote('')
          setFileKey((value) => value + 1)
        })
      }}
    >
      <input type="hidden" name="taskId" value={taskId} />
      <select name="phase" aria-label="Photo phase" className={`${selectClass} max-w-36`} value={phase} onChange={(e) => setPhase(e.target.value)}>
        <option value="before">Before</option>
        <option value="progress">Progress</option>
        <option value="after">After</option>
      </select>
      <Input key={fileKey} name="photo" type="file" accept="image/jpeg,image/png,image/webp" required className="max-w-56" aria-label="Repair photo" />
      <Input name="note" placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} className="max-w-56" aria-label="Photo note" />
      <Button type="submit" variant="outline" disabled={pending} className="h-10 rounded-lg text-sm">
        {pending ? 'Uploading…' : 'Upload photo'}
      </Button>
    </form>
  )
}
