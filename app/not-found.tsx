import type { Metadata } from 'next'
import Link from 'next/link'
import { Compass, MapPinned } from 'lucide-react'

export const metadata: Metadata = {
  title: 'Page not found',
  robots: { index: false, follow: false },
}

export default function NotFound() {
  return (
    <main className="flex min-h-svh items-center justify-center bg-background px-6 py-16">
      <div className="w-full max-w-md space-y-5 text-center">
        <span className="mx-auto flex size-12 items-center justify-center rounded-xl bg-brand/10 text-brand">
          <Compass className="size-6" aria-hidden="true" />
        </span>
        <div className="space-y-2">
          <p className="text-[11px] font-semibold tracking-[0.18em] text-brand uppercase">404</p>
          <h1 className="font-heading text-2xl font-semibold text-ink">This page does not exist</h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            The link may be outdated, or the complaint is private and not visible to your account.
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          <Link
            href="/"
            className="inline-flex h-10 items-center rounded-lg bg-ink px-4 text-sm font-semibold text-white transition-colors hover:bg-ink-soft"
          >
            Go to home
          </Link>
          <Link
            href="/map"
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-border px-4 text-sm font-semibold text-foreground transition-colors hover:bg-muted"
          >
            <MapPinned className="size-4" aria-hidden="true" />
            Open the live map
          </Link>
        </div>
      </div>
    </main>
  )
}
