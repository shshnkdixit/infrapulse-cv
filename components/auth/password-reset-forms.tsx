'use client'

import { useActionState } from 'react'
import { requestPasswordResetAction, updatePasswordAction } from '@/lib/actions/auth'
import { initialFormState } from '@/lib/forms'
import { Field } from '@/components/layout-kit'
import { Input } from '@/components/ui/input'
import { SubmitButton } from '@/components/submit-button'
import type { Dictionary } from '@/lib/i18n'

export function ForgotPasswordForm({ t }: { t: Dictionary['app']['auth']['forgotForm'] }) {
  const [state, formAction] = useActionState(requestPasswordResetAction, initialFormState)

  return (
    <form action={formAction} className="space-y-5" noValidate>
      {state.status === 'success' && (
        <p className="rounded-lg border border-teal/25 bg-teal/5 px-3 py-2.5 text-sm text-foreground">
          {state.message}
        </p>
      )}
      {state.status === 'error' && state.message && (
        <p
          role="alert"
          className="rounded-lg border border-critical/25 bg-critical/10 px-3 py-2.5 text-sm text-critical"
        >
          {state.message}
        </p>
      )}

      <Field label={t.email} htmlFor="email" error={state.fieldErrors?.email} required>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder="you@example.com"
          className="h-11"
        />
      </Field>

      <SubmitButton pendingLabel={t.sending}>{t.submit}</SubmitButton>
    </form>
  )
}

export function ResetPasswordForm({ t }: { t: Dictionary['app']['auth']['resetForm'] }) {
  const [state, formAction] = useActionState(updatePasswordAction, initialFormState)

  return (
    <form action={formAction} className="space-y-5" noValidate>
      {state.status === 'error' && state.message && (
        <p
          role="alert"
          className="rounded-lg border border-critical/25 bg-critical/10 px-3 py-2.5 text-sm text-critical"
        >
          {state.message}
        </p>
      )}

      <Field
        label={t.newPassword}
        htmlFor="password"
        hint={t.hint}
        error={state.fieldErrors?.password}
        required
      >
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          className="h-11"
        />
      </Field>

      <Field label={t.confirm} htmlFor="confirmPassword" error={state.fieldErrors?.confirmPassword} required>
        <Input
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          required
          className="h-11"
        />
      </Field>

      <SubmitButton pendingLabel={t.saving}>{t.save}</SubmitButton>
    </form>
  )
}
