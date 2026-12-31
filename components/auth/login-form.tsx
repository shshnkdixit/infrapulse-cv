'use client'

import { useActionState } from 'react'
import Link from 'next/link'
import { signInAction } from '@/lib/actions/auth'
import { initialFormState } from '@/lib/forms'
import { Field } from '@/components/layout-kit'
import { Input } from '@/components/ui/input'
import { SubmitButton } from '@/components/submit-button'
import type { Dictionary } from '@/lib/i18n'

export function LoginForm({
  next,
  t,
}: {
  next?: string
  t: Dictionary['app']['auth']['loginForm']
}) {
  const [state, formAction] = useActionState(signInAction, initialFormState)

  return (
    <form action={formAction} className="space-y-5" noValidate>
      {next && <input type="hidden" name="next" value={next} />}

      {state.status === 'error' && state.message && (
        <p
          role="alert"
          className="rounded-lg border border-critical/25 bg-critical/10 px-3 py-2.5 text-sm text-critical"
        >
          {state.message}
        </p>
      )}

      <Field label={t.email} htmlFor="email" error={state.fieldErrors?.email}>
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

      <Field label={t.password} htmlFor="password" error={state.fieldErrors?.password}>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          placeholder="••••••••"
          className="h-11"
          aria-invalid={Boolean(state.fieldErrors?.password)}
        />
      </Field>

      <div className="flex justify-end">
        <Link href="/forgot-password" className="text-sm font-medium text-brand hover:underline">
          {t.forgot}
        </Link>
      </div>

      <SubmitButton pendingLabel={t.signingIn}>{t.signIn}</SubmitButton>
    </form>
  )
}
