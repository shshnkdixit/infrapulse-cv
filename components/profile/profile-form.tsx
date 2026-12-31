'use client'

import { useActionState } from 'react'
import { CheckCircle2, TriangleAlert } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Field } from '@/components/layout-kit'
import { SubmitButton } from '@/components/submit-button'
import { updateProfileAction } from '@/lib/actions/account'
import { initialFormState } from '@/lib/forms'

export function ProfileForm({
  fullName,
  phone,
}: {
  fullName: string
  phone: string
}) {
  const [state, formAction] = useActionState(updateProfileAction, initialFormState)

  return (
    <form action={formAction} className="space-y-4" noValidate>
      {state.status === 'error' && state.message && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg bg-critical/10 px-3 py-2.5 text-sm text-critical"
        >
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{state.message}</span>
        </div>
      )}
      {state.status === 'success' && state.message && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-lg bg-success/10 px-3 py-2.5 text-sm text-success"
        >
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{state.message}</span>
        </div>
      )}

      <Field label="Full name" htmlFor="full_name" required error={state.fieldErrors?.full_name}>
        <Input
          id="full_name"
          name="full_name"
          autoComplete="name"
          required
          maxLength={80}
          defaultValue={fullName}
          className="h-10 rounded-lg"
        />
      </Field>

      <Field
        label="Phone number"
        htmlFor="phone"
        hint="Shared with the authority only when they need to reach you about a repair."
        error={state.fieldErrors?.phone}
      >
        <Input
          id="phone"
          name="phone"
          type="tel"
          autoComplete="tel"
          inputMode="tel"
          maxLength={16}
          defaultValue={phone}
          placeholder="+91 98xxxxxxxx"
          className="h-10 rounded-lg"
        />
      </Field>

      <SubmitButton className="h-10 w-auto px-5" pendingLabel="Saving…">
        Save changes
      </SubmitButton>
    </form>
  )
}
