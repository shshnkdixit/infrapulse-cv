'use client'

import { useMemo, useState, useTransition } from 'react'
import { LoaderCircle, Send, UserCheck } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { ADMIN_ONLY_REVIEW_STATUSES, STATUS_META, canReviewerSetStatus, type ReportStatus } from '@/lib/domain'
import { assignComplaintAction, reviewComplaintAction } from '@/lib/actions/admin'

// Mirrors the allowlist enforced by reviewComplaintAction on the server.
const REVIEWABLE: ReportStatus[] = [
  'verified',
  'in_progress',
  'repair_completed',
  'awaiting_confirmation',
  'resolved',
  'rejected',
  'duplicate',
  'on_hold',
  'escalated',
  'reopened',
]

const TITLE_SUGGESTIONS: Partial<Record<ReportStatus, string>> = {
  verified: 'Damage verified by reviewer',
  authority_assigned: 'Assigned to the road-owning authority',
  in_progress: 'Repair work started',
  repair_completed: 'Repair reported as completed',
  awaiting_confirmation: 'Waiting for citizen confirmation',
  resolved: 'Repair confirmed and closed',
  rejected: 'Report rejected',
  duplicate: 'Marked as duplicate',
  on_hold: 'Complaint put on hold',
  escalated: 'Escalated to a higher authority',
  reopened: 'Complaint reopened',
}

const selectClass =
  'h-10 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/25 focus-visible:outline-none'

export function ReviewPanel({
  reportId,
  currentStatus,
  authorities,
  departments,
  currentAuthorityId,
  currentDepartmentId,
  canAdminister,
}: {
  reportId: string
  currentStatus: ReportStatus
  authorities: { id: string; name: string; code: string }[]
  departments: { id: string; authority_id: string; name: string }[]
  currentAuthorityId: string | null
  currentDepartmentId: string | null
  canAdminister: boolean
}) {
  const options = useMemo(
    () =>
      REVIEWABLE.filter(
        (status) =>
          status !== currentStatus &&
          canReviewerSetStatus(currentStatus, status) &&
          (canAdminister || !ADMIN_ONLY_REVIEW_STATUSES.includes(status)),
      ),
    [currentStatus, canAdminister],
  )

  const [status, setStatus] = useState<ReportStatus>(options[0] ?? 'verified')
  const activeStatus = options.includes(status) ? status : (options[0] ?? 'verified')
  const [title, setTitle] = useState(TITLE_SUGGESTIONS[options[0] ?? 'verified'] ?? '')
  const [description, setDescription] = useState('')
  const [isPublic, setIsPublic] = useState(true)
  const [reviewPending, startReview] = useTransition()

  const [authorityId, setAuthorityId] = useState(currentAuthorityId ?? authorities[0]?.id ?? '')
  const [departmentId, setDepartmentId] = useState(currentDepartmentId ?? '')
  const [note, setNote] = useState('')
  const [assignPending, startAssign] = useTransition()

  const departmentOptions = departments.filter((dept) => dept.authority_id === authorityId)

  function handleStatusChange(next: ReportStatus) {
    setStatus(next)
    setTitle(TITLE_SUGGESTIONS[next] ?? '')
  }

  function submitReview(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    startReview(async () => {
      const result = await reviewComplaintAction({ reportId, status: activeStatus, title, description, isPublic })
      if (result.status === 'success') {
        toast.success(result.message ?? 'Update posted.')
        setDescription('')
      } else {
        toast.error(result.message ?? 'Could not post the update.')
      }
    })
  }

  function submitAssignment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!authorityId) {
      toast.error('Choose an authority first.')
      return
    }
    startAssign(async () => {
      const result = await assignComplaintAction({
        reportId,
        authorityId,
        departmentId: departmentId || null,
        note,
      })
      if (result.status === 'success') {
        toast.success(result.message ?? 'Assigned.')
        setNote('')
      } else {
        toast.error(result.message ?? 'Could not assign the complaint.')
      }
    })
  }

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <form
        onSubmit={submitReview}
        className="space-y-4 rounded-xl border border-border bg-card p-5 shadow-[0_1px_2px_rgba(16,27,45,0.04)]"
      >
        <div>
          <h2 className="text-sm font-semibold text-foreground">Post a review decision</h2>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Moves the complaint to a new status, adds a timeline entry and notifies the reporter.
          </p>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="review-status">New status</Label>
          <select
            id="review-status"
            value={activeStatus}
            onChange={(event) => handleStatusChange(event.target.value as ReportStatus)}
            className={selectClass}
          >
            {options.map((option) => (
              <option key={option} value={option}>
                {STATUS_META[option].label}
              </option>
            ))}
          </select>
          <p className="text-xs text-muted-foreground">{STATUS_META[activeStatus]?.description}</p>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="review-title">Update headline</Label>
          <input
            id="review-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={160}
            required
            minLength={3}
            className={selectClass}
            placeholder="What happened?"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="review-description">Details for the timeline</Label>
          <Textarea
            id="review-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={4}
            maxLength={1200}
            placeholder="Reason for rejection, inspection findings, repair summary…"
          />
        </div>

        <label className="flex items-center gap-2 text-sm text-foreground">
          <input
            type="checkbox"
            checked={isPublic}
            onChange={(event) => setIsPublic(event.target.checked)}
            className="size-4 rounded border-border text-brand focus-visible:ring-brand/30"
          />
          Visible to the citizen on their complaint timeline
        </label>

        <Button
          type="submit"
          disabled={reviewPending}
          className="h-10 rounded-lg px-4 text-sm font-semibold"
        >
          {reviewPending ? (
            <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Send className="size-4" aria-hidden="true" />
          )}
          {reviewPending ? 'Posting…' : 'Post decision'}
        </Button>
      </form>

      <form
        onSubmit={submitAssignment}
        className="space-y-4 rounded-xl border border-border bg-card p-5 shadow-[0_1px_2px_rgba(16,27,45,0.04)]"
      >
        <div>
          <h2 className="text-sm font-semibold text-foreground">Assign the road owner</h2>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Links the complaint to the authority and department responsible for this road, and marks
            ownership as verified.
          </p>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="assign-authority">Authority</Label>
          <select
            id="assign-authority"
            value={authorityId}
            onChange={(event) => {
              setAuthorityId(event.target.value)
              setDepartmentId('')
            }}
            className={selectClass}
            required
          >
            <option value="" disabled>
              Select an authority
            </option>
            {authorities.map((authority) => (
              <option key={authority.id} value={authority.id}>
                {authority.name} ({authority.code})
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="assign-department">Department (optional)</Label>
          <select
            id="assign-department"
            value={departmentId}
            onChange={(event) => setDepartmentId(event.target.value)}
            className={selectClass}
            disabled={departmentOptions.length === 0}
          >
            <option value="">
              {departmentOptions.length === 0 ? 'No departments mapped' : 'Not specified'}
            </option>
            {departmentOptions.map((dept) => (
              <option key={dept.id} value={dept.id}>
                {dept.name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="assign-note">Instruction to the authority (optional)</Label>
          <Textarea
            id="assign-note"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            rows={3}
            maxLength={600}
            placeholder="Ask for an inspection, mention access constraints, give a deadline…"
          />
        </div>

        <Button
          type="submit"
          disabled={assignPending || authorities.length === 0}
          variant="outline"
          className="h-10 rounded-lg px-4 text-sm font-semibold"
        >
          {assignPending ? (
            <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <UserCheck className="size-4" aria-hidden="true" />
          )}
          {assignPending ? 'Assigning…' : 'Assign complaint'}
        </Button>
      </form>
    </div>
  )
}
