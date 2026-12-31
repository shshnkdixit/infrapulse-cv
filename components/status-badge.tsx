import { cn } from '@/lib/utils'
import { getLocale } from '@/lib/i18n-server'
import { statusLabel, severityLabel, priorityLabel } from '@/lib/i18n'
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

export async function StatusBadge({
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
  const locale = await getLocale()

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
      {statusLabel(locale, status) || meta.label}
    </span>
  )
}

export async function SeverityBadge({
  severity,
  className,
}: {
  severity: Severity
  className?: string
}) {
  const tone = SEVERITY_TONES[severity] ?? 'neutral'
  const locale = await getLocale()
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
      {severityLabel(locale, severity) || SEVERITY_LABELS[severity] || severity}
    </span>
  )
}

export async function PriorityBadge({
  priority,
  className,
}: {
  priority: Priority
  className?: string
}) {
  const tone = PRIORITY_TONES[priority] ?? 'neutral'
  const locale = await getLocale()
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap',
        TONE_CLASSES[tone],
        className,
      )}
    >
      {priorityLabel(locale, priority) || PRIORITY_LABELS[priority] || priority}{locale === 'hi' ? ' प्राथमिकता' : ' priority'}
    </span>
  )
}

export const SEVERITY_OPTIONS = SEVERITIES
