export const CITY = 'Kanpur'
export const STATE = 'Uttar Pradesh'
export const CITY_CENTER: [number, number] = [26.4499, 80.3319]

/* ------------------------------------------------------------------ roles */

export const ROLES = [
  'citizen',
  'department_officer',
  'contractor',
  'admin',
  'super_admin',
] as const
export type Role = (typeof ROLES)[number]

export const ROLE_LABELS: Record<Role, string> = {
  citizen: 'Citizen',
  department_officer: 'Department Officer',
  contractor: 'Contractor',
  admin: 'Admin',
  super_admin: 'Super Admin',
}

export function isStaffRole(role: Role | null | undefined) {
  return role === 'admin' || role === 'super_admin' || role === 'department_officer'
}

export function isAdminRole(role: Role | null | undefined) {
  return role === 'admin' || role === 'super_admin'
}

/* --------------------------------------------------------------- categories */

export const CATEGORIES = [
  'pothole',
  'road_crack',
  'broken_surface',
  'waterlogging',
  'damaged_manhole',
  'road_subsidence',
  'drainage_damage',
  'other_hazard',
] as const
export type Category = (typeof CATEGORIES)[number]

export const CATEGORY_LABELS: Record<Category, string> = {
  pothole: 'Pothole',
  road_crack: 'Road crack',
  broken_surface: 'Broken road surface',
  waterlogging: 'Waterlogging',
  damaged_manhole: 'Damaged manhole',
  road_subsidence: 'Road subsidence',
  drainage_damage: 'Drainage-related road damage',
  other_hazard: 'Other road hazard',
}

export const CATEGORY_HINTS: Record<Category, string> = {
  pothole: 'Crater or depression in the carriageway.',
  road_crack: 'Longitudinal, transverse or alligator cracking.',
  broken_surface: 'Crumbling or missing bitumen / concrete layer.',
  waterlogging: 'Standing water that hides the road surface.',
  damaged_manhole: 'Missing, tilted or broken manhole cover.',
  road_subsidence: 'Sinking, cave-in or eroded shoulder.',
  drainage_damage: 'Damaged drain, culvert or kerb drain affecting the road.',
  other_hazard: 'Anything else that makes the road unsafe.',
}

/* ---------------------------------------------------------------- severity */

export const SEVERITIES = ['low', 'medium', 'high', 'critical'] as const
export type Severity = (typeof SEVERITIES)[number]

export const SEVERITY_LABELS: Record<Severity, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  critical: 'Critical',
}

export const SEVERITY_HINTS: Record<Severity, string> = {
  low: 'Cosmetic, no immediate risk to road users.',
  medium: 'Noticeable discomfort or minor vehicle damage risk.',
  high: 'Serious hazard, especially for two-wheelers at night.',
  critical: 'Immediate danger to life or property. Needs urgent attention.',
}

/* ---------------------------------------------------------------- priority */

export const PRIORITIES = ['low', 'normal', 'high', 'urgent'] as const
export type Priority = (typeof PRIORITIES)[number]

export const PRIORITY_LABELS: Record<Priority, string> = {
  low: 'Low',
  normal: 'Normal',
  high: 'High',
  urgent: 'Urgent',
}

/* ------------------------------------------------------------------ status */

export const LIFECYCLE = [
  'submitted',
  'ai_verification',
  'pending_review',
  'verified',
  'authority_assigned',
  'in_progress',
  'repair_completed',
  'awaiting_confirmation',
  'resolved',
] as const

export const EXTRA_STATUSES = [
  'rejected',
  'duplicate',
  'on_hold',
  'reopened',
  'escalated',
] as const

export const STATUSES = [...LIFECYCLE, ...EXTRA_STATUSES] as const
export type ReportStatus = (typeof STATUSES)[number]

export type Tone = 'neutral' | 'info' | 'progress' | 'warning' | 'danger' | 'success'

export type StatusMeta = {
  label: string
  description: string
  tone: Tone
}

export const STATUS_META: Record<ReportStatus, StatusMeta> = {
  submitted: {
    label: 'Submitted',
    description: 'Report received with its location, category and evidence.',
    tone: 'info',
  },
  ai_verification: {
    label: 'AI Verification',
    description: 'Queued for automated damage detection and image authenticity checks.',
    tone: 'info',
  },
  pending_review: {
    label: 'Pending Review',
    description: 'Waiting for a reviewer to confirm the damage and the road owner.',
    tone: 'warning',
  },
  verified: {
    label: 'Verified',
    description: 'Damage confirmed by a reviewer at the road-owning authority.',
    tone: 'progress',
  },
  authority_assigned: {
    label: 'Authority Assigned',
    description: 'Assigned to the responsible authority, department and crew.',
    tone: 'progress',
  },
  in_progress: {
    label: 'In Progress',
    description: 'Repair work has started on site.',
    tone: 'progress',
  },
  repair_completed: {
    label: 'Repair Completed',
    description: 'The crew reported the repair as finished.',
    tone: 'progress',
  },
  awaiting_confirmation: {
    label: 'Awaiting Confirmation',
    description: 'Waiting for the citizen or an officer to confirm the repair.',
    tone: 'warning',
  },
  resolved: {
    label: 'Resolved',
    description: 'Repair confirmed and the complaint is closed.',
    tone: 'success',
  },
  rejected: {
    label: 'Rejected',
    description: 'The report could not be accepted. The reason is recorded.',
    tone: 'danger',
  },
  duplicate: {
    label: 'Duplicate',
    description: 'This report duplicates an existing complaint.',
    tone: 'neutral',
  },
  on_hold: {
    label: 'On Hold',
    description: 'Work is paused pending a decision or external dependency.',
    tone: 'warning',
  },
  reopened: {
    label: 'Reopened',
    description: 'The complaint was reopened after the repair was disputed.',
    tone: 'danger',
  },
  escalated: {
    label: 'Escalated',
    description: 'Escalated to a higher authority for action.',
    tone: 'danger',
  },
}

export const TONE_CLASSES: Record<Tone, string> = {
  neutral: 'bg-muted text-muted-foreground ring-border',
  info: 'bg-brand/10 text-brand ring-brand/25',
  progress: 'bg-teal/10 text-teal ring-teal/25',
  warning: 'bg-warning/10 text-warning ring-warning/25',
  danger: 'bg-critical/10 text-critical ring-critical/25',
  success: 'bg-success/10 text-success ring-success/25',
}

export const TONE_DOTS: Record<Tone, string> = {
  neutral: 'bg-muted-foreground',
  info: 'bg-brand',
  progress: 'bg-teal',
  warning: 'bg-warning',
  danger: 'bg-critical',
  success: 'bg-success',
}

export const SEVERITY_TONES: Record<Severity, Tone> = {
  low: 'info',
  medium: 'warning',
  high: 'danger',
  critical: 'danger',
}

export const PRIORITY_TONES: Record<Priority, Tone> = {
  low: 'neutral',
  normal: 'info',
  high: 'warning',
  urgent: 'danger',
}

export const OWNERSHIP_LABELS: Record<string, string> = {
  unverified: 'Ownership unverified',
  verified: 'Ownership verified',
  ambiguous: 'Shared / ambiguous ownership',
}

export const AI_STATUS_LABELS: Record<string, string> = {
  not_configured: 'AI verification pending',
  pending: 'AI verification pending',
  completed: 'AI verification completed',
  failed: 'AI verification failed',
}

/** Statuses a reviewer may move a report into, in workflow order. */
export const REVIEW_TRANSITIONS: ReportStatus[] = [
  'pending_review',
  'verified',
  'authority_assigned',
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

/** Review statuses only admins and super admins may set from the review console. */
export const ADMIN_ONLY_REVIEW_STATUSES: ReportStatus[] = ['rejected', 'duplicate', 'resolved']

/** Review statuses a department officer can set. */
export const STAFF_REVIEW_STATUSES: ReportStatus[] = [
  'verified',
  'authority_assigned',
  'in_progress',
  'repair_completed',
  'awaiting_confirmation',
  'on_hold',
  'escalated',
  'reopened',
]

/**
 * Server-side guard for reviewer status changes. Mirrors the workflow rules
 * shown in the review console: the lifecycle moves forward, closed complaints
 * must be reopened before they can move again, and 'duplicate' is always allowed.
 */
export function canReviewerSetStatus(from: string, to: string) {
  if (from === to) return false
  if (to === 'duplicate') return true
  if (to === 'reopened') return ['resolved', 'rejected', 'duplicate', 'awaiting_confirmation'].includes(from)
  if (LIFECYCLE.includes(to as (typeof LIFECYCLE)[number])) {
    const fromIndex = LIFECYCLE.indexOf(from as (typeof LIFECYCLE)[number])
    const toIndex = LIFECYCLE.indexOf(to as (typeof LIFECYCLE)[number])
    if (fromIndex === -1) return true
    return toIndex > fromIndex
  }
  return true
}

export const EVIDENCE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
] as const

export const MAX_EVIDENCE_BYTES = 10 * 1024 * 1024

/* -------------------------------------------------------------- formatting */

const dateTimeFormatter = new Intl.DateTimeFormat('en-IN', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Asia/Kolkata',
})

const dateFormatter = new Intl.DateTimeFormat('en-IN', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  timeZone: 'Asia/Kolkata',
})

export function formatDateTime(value: string | Date | null | undefined) {
  if (!value) return '—'
  const date = typeof value === 'string' ? new Date(value) : value
  if (Number.isNaN(date.getTime())) return '—'
  return dateTimeFormatter.format(date)
}

export function formatDate(value: string | Date | null | undefined) {
  if (!value) return '—'
  const date = typeof value === 'string' ? new Date(value) : value
  if (Number.isNaN(date.getTime())) return '—'
  return dateFormatter.format(date)
}

export function timeAgo(value: string | Date | null | undefined) {
  if (!value) return '—'
  const date = typeof value === 'string' ? new Date(value) : value
  const seconds = Math.round((Date.now() - date.getTime()) / 1000)
  if (Number.isNaN(seconds)) return '—'
  if (seconds < 60) return 'just now'
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.round(hours / 24)
  if (days < 30) return `${days}d ago`
  const months = Math.round(days / 30)
  if (months < 12) return `${months}mo ago`
  return `${Math.round(months / 12)}y ago`
}

export function formatHours(hours: number | string | null | undefined) {
  if (hours === null || hours === undefined) return 'Not available yet'
  const value = typeof hours === 'string' ? Number(hours) : hours
  if (!Number.isFinite(value)) return 'Not available yet'
  if (value < 1) return `${Math.round(value * 60)} min`
  if (value < 48) return `${value.toFixed(1)} hrs`
  return `${(value / 24).toFixed(1)} days`
}

export function formatBytes(bytes: number | null | undefined) {
  if (!bytes) return '—'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
