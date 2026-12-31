import type { Severity } from '@/lib/domain'

export const SEVERITY_COLORS: Record<Severity, string> = {
  low: '#0d9488',
  medium: '#2563eb',
  high: '#d97706',
  critical: '#dc2626',
}
