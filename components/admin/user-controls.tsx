'use client'

import { useState, useTransition } from 'react'
import { LoaderCircle, Power } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ROLE_LABELS, ROLES, type Role } from '@/lib/domain'
import { setUserActiveAction, setUserRoleAction } from '@/lib/actions/admin'

const ELEVATED: Role[] = ['admin', 'super_admin']

const selectClass =
  'h-9 rounded-lg border border-border bg-card px-2.5 text-xs font-medium text-foreground focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/25 focus-visible:outline-none'

export function UserControls({
  userId,
  role,
  isActive,
  isSelf,
  canElevate,
}: {
  userId: string
  role: Role
  isActive: boolean
  isSelf: boolean
  canElevate: boolean
}) {
  const [currentRole, setCurrentRole] = useState<Role>(role)
  const [rolePending, startRole] = useTransition()
  const [activePending, startActive] = useTransition()

  function changeRole(next: Role) {
    const previous = currentRole
    setCurrentRole(next)
    startRole(async () => {
      const result = await setUserRoleAction(userId, next)
      if (result.status === 'success') {
        toast.success(result.message ?? 'Role updated.')
      } else {
        setCurrentRole(previous)
        toast.error(result.message ?? 'Could not update the role.')
      }
    })
  }

  function toggleActive() {
    startActive(async () => {
      const result = await setUserActiveAction(userId, !isActive)
      if (result.status === 'success') toast.success(result.message ?? 'Account updated.')
      else toast.error(result.message ?? 'Could not update the account.')
    })
  }

  if (isSelf) {
    return (
      <span className="text-xs text-muted-foreground">
        {ROLE_LABELS[currentRole]} · this is you
      </span>
    )
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="sr-only" htmlFor={`role-${userId}`}>
        Role
      </label>
      <select
        id={`role-${userId}`}
        value={currentRole}
        disabled={rolePending}
        onChange={(event) => changeRole(event.target.value as Role)}
        className={selectClass}
      >
        {ROLES.map((option) => (
          <option
            key={option}
            value={option}
            disabled={ELEVATED.includes(option) && !canElevate && option !== currentRole}
          >
            {ROLE_LABELS[option]}
          </option>
        ))}
      </select>

      <Button
        type="button"
        variant="outline"
        disabled={activePending}
        onClick={toggleActive}
        className="h-9 rounded-lg px-3 text-xs font-semibold"
      >
        {activePending || rolePending ? (
          <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
        ) : (
          <Power className="size-3.5" aria-hidden="true" />
        )}
        {isActive ? 'Disable' : 'Enable'}
      </Button>
    </div>
  )
}
