'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { RotateCcw, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error('[v0] page render failed:', error.message)
  }, [error])

  return (
    <div
      role="alert"
      className="mx-auto max-w-lg space-y-4 rounded-xl border border-critical/25 bg-card px-6 py-8 text-center"
    >
      <span className="mx-auto flex size-11 items-center justify-center rounded-xl bg-critical/10 text-critical">
        <TriangleAlert className="size-5" aria-hidden="true" />
      </span>
      <div className="space-y-1.5">
        <h1 className="text-lg font-semibold text-foreground">Something went wrong on this page</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          The page could not be loaded. Your data has not been changed. Try again, or head back to
          your dashboard.
        </p>
        {error.digest && (
          <p className="font-mono text-[11px] text-muted-foreground">Reference: {error.digest}</p>
        )}
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <Button onClick={reset} className="h-10 rounded-lg px-4 text-sm font-semibold">
          <RotateCcw className="size-4" aria-hidden="true" />
          Try again
        </Button>
        <Button asChild variant="outline" className="h-10 rounded-lg px-4 text-sm font-semibold">
          <Link href="/dashboard">Back to dashboard</Link>
        </Button>
      </div>
    </div>
  )
}
