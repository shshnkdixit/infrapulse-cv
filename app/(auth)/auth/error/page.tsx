import type { Metadata } from 'next'
import Link from 'next/link'
import { TriangleAlert } from 'lucide-react'

export const metadata: Metadata = {
  title: 'Sign-in link problem',
  robots: { index: false, follow: false },
}

export default function AuthErrorPage() {
  return (
    <div className="space-y-8">
      <div>
        <span className="flex size-11 items-center justify-center rounded-xl bg-warning/10 text-warning">
          <TriangleAlert className="size-5" aria-hidden="true" />
        </span>
        <h2 className="mt-4 text-2xl font-semibold text-ink">That link did not work</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          The confirmation or password reset link is invalid or has expired. Links can only be used
          once, and they expire after a short time.
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Link
          href="/login"
          className="inline-flex h-11 items-center justify-center rounded-lg bg-ink px-5 text-sm font-semibold text-white transition-colors hover:bg-ink-soft"
        >
          Back to sign in
        </Link>
        <Link
          href="/forgot-password"
          className="inline-flex h-11 items-center justify-center rounded-lg border border-border px-5 text-sm font-semibold text-foreground transition-colors hover:bg-muted"
        >
          Request a new reset link
        </Link>
      </div>
    </div>
  )
}
