import type { Metadata } from 'next'
import Link from 'next/link'
import { LoginForm } from '@/components/auth/login-form'

export const metadata: Metadata = { title: 'Sign in' }

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>
}) {
  const { next, error } = await searchParams

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-semibold text-ink">Welcome back</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Sign in to report road damage, track your complaints and get repair updates.
        </p>
      </div>

      {error === 'account_disabled' && (
        <p
          role="alert"
          className="rounded-lg border border-critical/25 bg-critical/10 px-3 py-2.5 text-sm text-critical"
        >
          This account has been disabled. Contact an administrator to restore access.
        </p>
      )}

      <LoginForm next={next} />

      <p className="text-sm text-muted-foreground">
        New to InfraPulse?{' '}
        <Link href="/signup" className="font-medium text-brand hover:underline">
          Create a citizen account
        </Link>
      </p>
    </div>
  )
}
