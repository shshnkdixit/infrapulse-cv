'use client'

import { useActionState } from 'react'
import { signUpAction } from '@/lib/actions/auth'
import { initialFormState } from '@/lib/forms'
import { Field } from '@/components/layout-kit'
import { Input } from '@/components/ui/input'
import { SubmitButton } from '@/components/submit-button'
import type { Dictionary } from '@/lib/i18n'

export function SignupForm({ t }: { t: Dictionary['app']['auth']['signupForm'] }) {
  const [state, formAction] = useActionState(signUpAction, initialFormState)

  if (state.status === 'success') {
    return (
      <div className="space-y-4 rounded-xl border border-teal/25 bg-teal/5 p-5">
        <p className="text-sm font-semibold text-foreground">{t.successTitle}</p>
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

      <Field label={t.fullName} htmlFor="fullName" error={state.fieldErrors?.fullName} required>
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

      <Field label={t.email} htmlFor="email" error={state.fieldErrors?.email} required>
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

      <Field label={t.mobile} htmlFor="phone" hint={t.mobileHint} error={state.fieldErrors?.phone}>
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
        label={t.password}
        htmlFor="password"
        hint={t.passwordHint}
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

      <SubmitButton pendingLabel={t.creating}>{t.create}</SubmitButton>
    </form>
  )
}
