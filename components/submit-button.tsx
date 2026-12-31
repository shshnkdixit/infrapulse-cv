'use client'

import { useFormStatus } from 'react-dom'
import { LoaderCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export function SubmitButton({
  children,
  pendingLabel,
  className,
  variant = 'default',
  size = 'lg',
  disabled,
}: {
  children: React.ReactNode
  pendingLabel?: string
  className?: string
  variant?: 'default' | 'outline' | 'secondary' | 'ghost' | 'destructive' | 'link'
  size?: 'default' | 'sm' | 'lg'
  disabled?: boolean
}) {
  const { pending } = useFormStatus()

  return (
    <Button
      type="submit"
      variant={variant}
      size={size}
      disabled={pending || disabled}
      className={cn('h-11 w-full rounded-xl text-sm font-semibold', className)}
    >
      {pending && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
      {pending ? (pendingLabel ?? 'Working…') : children}
    </Button>
  )
}
