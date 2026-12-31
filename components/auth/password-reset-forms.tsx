'use client'

import { useActionState } from 'react'
import { requestPasswordResetAction, updatePasswordAction } from '@/lib/actions/auth'
import { initialFormState } from '@/lib/forms'
import { Field } from '@/components/layout-kit'
import { Input } from '@/components/ui/input'
import { SubmitButton } from '@/components/submit-button'

export function ForgotPasswordForm() {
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

      <Field label="Email" htmlFor="email" error={state.fieldErrors?.email} required>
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

      <SubmitButton pendingLabel="Sending link…">Send reset link</SubmitButton>
    </form>
  )
}

export function ResetPasswordForm() {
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
        label="New password"
        htmlFor="password"
        hint="At least 8 characters, with both letters and numbers."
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

      <Field label="Confirm password" htmlFor="confirmPassword" error={state.fieldErrors?.confirmPassword} required>
        <Input
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          required
          className="h-11"
        />
      </Field>

      <SubmitButton pendingLabel="Saving password…">Save new password</SubmitButton>
    </form>
  )
}
