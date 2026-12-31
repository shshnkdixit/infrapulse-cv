'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { CheckCircle2, LoaderCircle, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { confirmResolutionAction } from '@/lib/actions/reports'

export function ResolutionConfirm({ reportId }: { reportId: string }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [choice, setChoice] = useState<'confirmed' | 'disputed' | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  function respond(confirmed: boolean) {
    setError(null)
    setMessage(null)
    startTransition(async () => {
      const result = await confirmResolutionAction(reportId, confirmed)
      if (result.status === 'error') {
        setError(result.message ?? 'Something went wrong. Try again.')
        return
      }
      setChoice(confirmed ? 'confirmed' : 'disputed')
      setMessage(result.message ?? null)
      router.refresh()
    })
  }

  if (choice) {
    return (
      <p
        role="status"
        className="flex items-center gap-2 rounded-lg bg-muted px-3 py-2.5 text-sm font-medium text-foreground"
      >
        {choice === 'confirmed' ? (
          <CheckCircle2 className="size-4 text-teal" aria-hidden="true" />
        ) : (
          <RotateCcw className="size-4 text-warning" aria-hidden="true" />
        )}
        {message}
      </p>
    )
  }

  return (
    <div className="space-y-3">
      <p className="text-sm leading-relaxed text-muted-foreground">
        The authority marked this repair as done. Confirm only if the road is actually fixed on the spot.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          onClick={() => respond(true)}
          disabled={pending}
          className="h-10 rounded-lg px-4 text-sm font-semibold"
        >
          {pending ? (
            <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="size-4" aria-hidden="true" />
          )}
          Confirm repair
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => respond(false)}
          disabled={pending}
          className="h-10 rounded-lg px-4 text-sm font-semibold"
        >
          <RotateCcw className="size-4" aria-hidden="true" />
          Not fixed — reopen
        </Button>
      </div>
      {error && (
        <p className="text-xs font-medium text-critical" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
