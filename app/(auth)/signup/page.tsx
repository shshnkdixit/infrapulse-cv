import type { Metadata } from 'next'
import Link from 'next/link'
import { SignupForm } from '@/components/auth/signup-form'
import { getDictionary } from '@/lib/i18n-server'

export const metadata: Metadata = { title: 'Create an account' }

export default async function SignupPage() {
  const { dict } = await getDictionary()
  const copy = dict.app.auth.signup

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-semibold text-ink">{copy.title}</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{copy.subtitle}</p>
      </div>

      <SignupForm t={dict.app.auth.signupForm} />

      <p className="text-sm text-muted-foreground">
        {copy.haveAccount}{' '}
        <Link href="/login" className="font-medium text-brand hover:underline">
          {copy.signIn}
        </Link>
      </p>
    </div>
  )
}
