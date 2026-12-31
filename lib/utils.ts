import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Only allows same-origin relative paths for post-login redirects.
 * Rejects protocol-relative (`//evil.com`) and backslash (`/\evil.com`) tricks.
 */
export function safeNextPath(value: unknown, fallback = '/dashboard') {
  if (typeof value !== 'string') return fallback
  if (!/^\/(?!\/)[^\\\s]*$/.test(value)) return fallback
  return value
}
