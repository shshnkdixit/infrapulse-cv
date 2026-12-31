import type { Metadata } from 'next'
import Link from 'next/link'
import { TriangleAlert } from 'lucide-react'
import { getDictionary } from '@/lib/i18n-server'

export const metadata: Metadata = {
  title: 'Sign-in link problem',
  robots: { index: false, follow: false },
}

export default async function AuthErrorPage() {
  const { dict } = await getDictionary()
  const copy = dict.app.auth.error

  return (
    <div className="space-y-8">
      <div>
        <span className="flex size-11 items-center justify-center rounded-xl bg-warning/10 text-warning">
          <TriangleAlert className="size-5" aria-hidden="true" />
        </span>
        <h2 className="mt-4 text-2xl font-semibold text-ink">{copy.title}</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{copy.body}</p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Link
          href="/login"
          className="inline-flex h-11 items-center justify-center rounded-lg bg-ink px-5 text-sm font-semibold text-white transition-colors hover:bg-ink-soft"
        >
          {copy.backToSignIn}
        </Link>
        <Link
          href="/forgot-password"
          className="inline-flex h-11 items-center justify-center rounded-lg border border-border px-5 text-sm font-semibold text-foreground transition-colors hover:bg-muted"
        >
          {copy.requestNew}
        </Link>
      </div>
    </div>
  )
}
