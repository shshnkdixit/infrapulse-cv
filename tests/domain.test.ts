import { describe, expect, it } from 'vitest'
import {
  ADMIN_ONLY_REVIEW_STATUSES,
  STAFF_REVIEW_STATUSES,
  canReviewerSetStatus,
  formatHours,
  isAdminRole,
  isStaffRole,
  STATUS_META,
  STATUSES,
} from '@/lib/domain'

describe('role helpers', () => {
  it('treats department officers, admins and super admins as staff', () => {
    expect(isStaffRole('department_officer')).toBe(true)
    expect(isStaffRole('admin')).toBe(true)
    expect(isStaffRole('super_admin')).toBe(true)
    expect(isStaffRole('citizen')).toBe(false)
    expect(isStaffRole('contractor')).toBe(false)
  })

  it('only admins and super admins are admins', () => {
    expect(isAdminRole('admin')).toBe(true)
    expect(isAdminRole('super_admin')).toBe(true)
    expect(isAdminRole('department_officer')).toBe(false)
    expect(isAdminRole('citizen')).toBe(false)
  })
})

describe('canReviewerSetStatus', () => {
  it('moves the lifecycle forward only', () => {
    expect(canReviewerSetStatus('pending_review', 'verified')).toBe(true)
    expect(canReviewerSetStatus('verified', 'in_progress')).toBe(true)
    expect(canReviewerSetStatus('in_progress', 'pending_review')).toBe(false)
    expect(canReviewerSetStatus('resolved', 'verified')).toBe(false)
  })

  it('rejects a no-op change', () => {
    expect(canReviewerSetStatus('verified', 'verified')).toBe(false)
  })

  it('requires reopening a closed complaint before moving it again', () => {
    expect(canReviewerSetStatus('resolved', 'reopened')).toBe(true)
    expect(canReviewerSetStatus('rejected', 'reopened')).toBe(true)
    expect(canReviewerSetStatus('rejected', 'verified')).toBe(true)
    expect(canReviewerSetStatus('duplicate', 'reopened')).toBe(true)
  })

  it('always allows marking duplicate and allowing escalation from any state', () => {
    expect(canReviewerSetStatus('in_progress', 'duplicate')).toBe(true)
    expect(canReviewerSetStatus('pending_review', 'escalated')).toBe(true)
  })

  it('restricts rejection, duplicate and resolved to admins via the status lists', () => {
    for (const status of ADMIN_ONLY_REVIEW_STATUSES) {
      expect(STAFF_REVIEW_STATUSES).not.toContain(status)
    }
    expect(ADMIN_ONLY_REVIEW_STATUSES).toEqual(['rejected', 'duplicate', 'resolved'])
  })
})

describe('status metadata', () => {
  it('has a label and tone for every status', () => {
    for (const status of STATUSES) {
      expect(STATUS_META[status]?.label).toBeTruthy()
      expect(STATUS_META[status]?.tone).toBeTruthy()
    }
  })
})

describe('formatHours', () => {
  it('returns a placeholder for missing values', () => {
    expect(formatHours(null)).toBe('Not available yet')
    expect(formatHours(undefined)).toBe('Not available yet')
    expect(formatHours(Number.NaN)).toBe('Not available yet')
  })

  it('formats minutes, hours and days', () => {
    expect(formatHours(0.5)).toBe('30 min')
    expect(formatHours(6)).toBe('6.0 hrs')
    expect(formatHours(72)).toBe('3.0 days')
  })
})
