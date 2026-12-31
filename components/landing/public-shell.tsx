import { getSession } from '@/lib/auth'
import { getLocale } from '@/lib/i18n-server'
import { SiteHeader } from '@/components/landing/site-header'
import { SiteFooter } from '@/components/landing/site-footer'

export async function PublicShell({ children }: { children: React.ReactNode }) {
  const [session, locale] = await Promise.all([getSession(), getLocale()])

  return (
    <div lang={locale} className="flex min-h-svh flex-col bg-background">
      <SiteHeader signedIn={Boolean(session)} />
      <main id="main-content" className="flex-1">
        {children}
      </main>
      <SiteFooter />
    </div>
  )
}
