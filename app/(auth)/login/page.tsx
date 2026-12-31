import type { Metadata } from 'next'
import Link from 'next/link'
import { LoginForm } from '@/components/auth/login-form'
import { getDictionary } from '@/lib/i18n-server'

export const metadata: Metadata = { title: 'Sign in' }

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>
}) {
  const { next, error } = await searchParams
  const { dict } = await getDictionary()
  const copy = dict.app.auth.login

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-semibold text-ink">{copy.title}</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{copy.subtitle}</p>
      </div>

      {error === 'account_disabled' && (
        <p
          role="alert"
          className="rounded-lg border border-critical/25 bg-critical/10 px-3 py-2.5 text-sm text-critical"
        >
          {copy.disabled}
        </p>
      )}

      <LoginForm next={next} t={dict.app.auth.loginForm} />

      <p className="text-sm text-muted-foreground">
        {copy.newHere}{' '}
        <Link href="/signup" className="font-medium text-brand hover:underline">
          {copy.createAccount}
        </Link>
      </p>
    </div>
  )
}
