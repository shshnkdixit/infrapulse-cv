import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { Brand } from '@/components/brand'
import { LanguageSwitcher } from '@/components/language-switcher'
import { getDictionary } from '@/lib/i18n-server'

export async function SiteHeader({ signedIn }: { signedIn: boolean }) {
  const { locale, dict } = await getDictionary()

  const navLinks = [
    { href: '#how-it-works', label: dict.ui.howItWorks },
    { href: '#capabilities', label: dict.ui.capabilities },
    { href: '#authorities', label: dict.ui.forAuthorities },
    { href: '/map', label: dict.ui.liveMap },
    { href: '/transparency', label: dict.ui.transparency },
  ]

  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-6 px-4 sm:px-6">
        <Brand />

        <nav aria-label="Primary" className="hidden items-center gap-7 md:flex">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <LanguageSwitcher locale={locale} />
          {signedIn ? (
            <Link
              href="/dashboard"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-ink px-3.5 text-sm font-medium whitespace-nowrap text-white transition-colors hover:bg-ink-soft"
            >
              {dict.ui.dashboard}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="hidden h-9 items-center rounded-lg px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted sm:inline-flex"
              >
                {dict.ui.signIn}
              </Link>
              <Link
                href="/signup"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-ink px-3.5 text-sm font-medium whitespace-nowrap text-white transition-colors hover:bg-ink-soft"
              >
                {dict.ui.reportIssue}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  )
}
