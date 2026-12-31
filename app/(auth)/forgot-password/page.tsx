import type { Metadata } from 'next'
import Link from 'next/link'
import { ForgotPasswordForm } from '@/components/auth/password-reset-forms'
import { getDictionary } from '@/lib/i18n-server'

export const metadata: Metadata = { title: 'Reset your password' }

export default async function ForgotPasswordPage() {
  const { dict } = await getDictionary()
  const copy = dict.app.auth.forgot

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-semibold text-ink">{copy.title}</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{copy.subtitle}</p>
      </div>

      <ForgotPasswordForm t={dict.app.auth.forgotForm} />

      <p className="text-sm text-muted-foreground">
        {copy.remembered}{' '}
        <Link href="/login" className="font-medium text-brand hover:underline">
          {copy.backToSignIn}
        </Link>
      </p>
    </div>
  )
}
