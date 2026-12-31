import type { Metadata } from 'next'
import { ResetPasswordForm } from '@/components/auth/password-reset-forms'

export const metadata: Metadata = { title: 'Choose a new password' }

export default function ResetPasswordPage() {
  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-semibold text-ink">Choose a new password</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Pick something you have not used before. You will be signed in straight after saving.
        </p>
      </div>

      <ResetPasswordForm />
    </div>
  )
}
