import type { Metadata } from 'next'
import { ResetPasswordForm } from '@/components/auth/password-reset-forms'
import { getDictionary } from '@/lib/i18n-server'

export const metadata: Metadata = { title: 'Choose a new password' }

export default async function ResetPasswordPage() {
  const { dict } = await getDictionary()
  const copy = dict.app.auth.reset

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-semibold text-ink">{copy.title}</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{copy.subtitle}</p>
      </div>

      <ResetPasswordForm t={dict.app.auth.resetForm} />
    </div>
  )
}
