'use client'

import { useTransition } from 'react'
import { LoaderCircle, Power } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { setAuthorityActiveAction } from '@/lib/actions/admin'

export function AuthorityToggle({
  authorityId,
  authorityName,
  isActive,
}: {
  authorityId: string
  authorityName: string
  isActive: boolean
}) {
  const [pending, startTransition] = useTransition()

  return (
    <Button
      type="button"
      variant="outline"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await setAuthorityActiveAction(authorityId, !isActive)
          if (result.status === 'success') toast.success(result.message ?? 'Updated.')
          else toast.error(result.message ?? `Could not update ${authorityName}.`)
        })
      }
      className="h-9 rounded-lg px-3 text-xs font-semibold"
    >
      {pending ? (
        <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
      ) : (
        <Power className="size-3.5" aria-hidden="true" />
      )}
      {pending ? 'Saving…' : isActive ? 'Deactivate' : 'Activate'}
    </Button>
  )
}
