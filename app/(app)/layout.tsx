import type { Metadata } from 'next'
import { requireUser } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { AppShell } from '@/components/app-shell'
import { Toaster } from '@/components/ui/sonner'
import { getLocale } from '@/lib/i18n-server'

export const metadata: Metadata = {
  robots: { index: false, follow: false },
}

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const [session, locale] = await Promise.all([requireUser(), getLocale()])
  const supabase = await createClient()

  const { count } = await supabase
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', session.id)
    .is('read_at', null)

  const fullName = session.profile.full_name?.trim() || session.email?.split('@')[0] || 'Citizen'

  return (
    <>
      <AppShell
        role={session.profile.role}
        fullName={fullName}
        email={session.email ?? ''}
        unreadCount={count ?? 0}
        locale={locale}
      >
        {children}
      </AppShell>
      <Toaster position="top-center" />
    </>
  )
}
