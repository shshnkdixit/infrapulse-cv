import type { Metadata } from 'next'
import Link from 'next/link'
import { SignupForm } from '@/components/auth/signup-form'

export const metadata: Metadata = { title: 'Create an account' }

export default function SignupPage() {
  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-semibold text-ink">Create your account</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          One account lets you report road damage, follow every complaint and confirm repairs.
        </p>
      </div>

      <SignupForm />

      <p className="text-sm text-muted-foreground">
        Already have an account?{' '}
        <Link href="/login" className="font-medium text-brand hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  )
}
