import { cn } from '@/lib/utils'
import {
  PRIORITY_LABELS,
  PRIORITY_TONES,
  SEVERITIES,
  SEVERITY_LABELS,
  SEVERITY_TONES,
  STATUS_META,
  TONE_CLASSES,
  TONE_DOTS,
  type Priority,
  type ReportStatus,
  type Severity,
} from '@/lib/domain'

export function StatusBadge({
  status,
  className,
  showDot = true,
}: {
  status: ReportStatus
  className?: string
  showDot?: boolean
}) {
  const meta = STATUS_META[status] ?? {
    label: status,
    description: '',
    tone: 'neutral' as const,
  }

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset whitespace-nowrap',
        TONE_CLASSES[meta.tone],
        className,
      )}
      title={meta.description}
    >
      {showDot && <span className={cn('size-1.5 rounded-full', TONE_DOTS[meta.tone])} aria-hidden="true" />}
      {meta.label}
    </span>
  )
}

export function SeverityBadge({
  severity,
  className,
}: {
  severity: Severity
  className?: string
}) {
  const tone = SEVERITY_TONES[severity] ?? 'neutral'
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap',
        TONE_CLASSES[tone],
        className,
      )}
    >
      {severity === 'critical' && (
        <span className="relative flex size-1.5" aria-hidden="true">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-critical opacity-70" />
          <span className="relative inline-flex size-1.5 rounded-full bg-critical" />
        </span>
      )}
      {SEVERITY_LABELS[severity] ?? severity}
    </span>
  )
}

export function PriorityBadge({
  priority,
  className,
}: {
  priority: Priority
  className?: string
}) {
  const tone = PRIORITY_TONES[priority] ?? 'neutral'
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap',
        TONE_CLASSES[tone],
        className,
      )}
    >
      {PRIORITY_LABELS[priority] ?? priority} priority
    </span>
  )
}

export const SEVERITY_OPTIONS = SEVERITIES
