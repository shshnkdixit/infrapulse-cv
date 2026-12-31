'use client'

import { useActionState } from 'react'
import { CheckCircle2, TriangleAlert } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Field } from '@/components/layout-kit'
import { SubmitButton } from '@/components/submit-button'
import { updateProfileAction } from '@/lib/actions/account'
import { initialFormState } from '@/lib/forms'
import type { Dictionary } from '@/lib/i18n'

export function ProfileForm({
  fullName,
  phone,
  t,
}: {
  fullName: string
  phone: string
  t: Dictionary['app']['profileForm']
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

      <Field label={t.fullName} htmlFor="full_name" required error={state.fieldErrors?.full_name}>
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

      <Field label={t.phone} htmlFor="phone" hint={t.phoneHint} error={state.fieldErrors?.phone}>
        <Input
          id="phone"
          name="phone"
          type="tel"
          autoComplete="tel"
          inputMode="tel"
          maxLength={16}
          defaultValue={phone}
          placeholder={t.placeholder}
          className="h-10 rounded-lg"
        />
      </Field>

      <SubmitButton className="h-10 w-auto px-5" pendingLabel={t.saving}>
        {t.submit}
      </SubmitButton>
    </form>
  )
}
