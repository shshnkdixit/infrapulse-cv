'use client'

import { useActionState } from 'react'
import { signUpAction } from '@/lib/actions/auth'
import { initialFormState } from '@/lib/forms'
import { Field } from '@/components/layout-kit'
import { Input } from '@/components/ui/input'
import { SubmitButton } from '@/components/submit-button'

export function SignupForm() {
  const [state, formAction] = useActionState(signUpAction, initialFormState)

  if (state.status === 'success') {
    return (
      <div className="space-y-4 rounded-xl border border-teal/25 bg-teal/5 p-5">
        <p className="text-sm font-semibold text-foreground">Confirm your email</p>
        <p className="text-sm leading-relaxed text-muted-foreground">{state.message}</p>
      </div>
    )
  }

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

      <Field label="Full name" htmlFor="fullName" error={state.fieldErrors?.fullName} required>
        <Input
          id="fullName"
          name="fullName"
          autoComplete="name"
          required
          placeholder="Ananya Verma"
          className="h-11"
          aria-invalid={Boolean(state.fieldErrors?.fullName)}
        />
      </Field>

      <Field label="Email" htmlFor="email" error={state.fieldErrors?.email} required>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder="you@example.com"
          className="h-11"
          aria-invalid={Boolean(state.fieldErrors?.email)}
        />
      </Field>

      <Field
        label="Mobile number"
        htmlFor="phone"
        hint="Used for repair notifications. Optional."
        error={state.fieldErrors?.phone}
      >
        <Input
          id="phone"
          name="phone"
          inputMode="numeric"
          autoComplete="tel-national"
          placeholder="9876543210"
          className="h-11"
          aria-invalid={Boolean(state.fieldErrors?.phone)}
        />
      </Field>

      <Field
        label="Password"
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
          placeholder="••••••••"
          className="h-11"
          aria-invalid={Boolean(state.fieldErrors?.password)}
        />
      </Field>

      <SubmitButton pendingLabel="Creating account…">Create my account</SubmitButton>
    </form>
  )
}
