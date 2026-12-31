'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { LogOut, Menu, ShieldCheck } from 'lucide-react'
import { Brand, BrandMark } from '@/components/brand'
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { signOutAction } from '@/lib/actions/auth'
import { ROLE_LABELS, isStaffRole, type Role } from '@/lib/domain'
import { dictionary, type Locale } from '@/lib/i18n'
import { navForRole, type NavItem } from '@/lib/nav'
import { LanguageSwitcher } from '@/components/language-switcher'
import { cn } from '@/lib/utils'

function isActive(pathname: string, href: string) {
  if (href === '/dashboard' || href === '/admin') return pathname === href
  return pathname === href || pathname.startsWith(`${href}/`)
}

function NavLink({
  item,
  active,
  onNavigate,
}: {
  item: NavItem
  active: boolean
  onNavigate?: () => void
}) {
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
        active
          ? 'bg-sidebar-accent text-white'
          : 'text-sidebar-foreground/75 hover:bg-sidebar-accent/60 hover:text-white',
      )}
    >
      <item.icon className={cn('size-4 shrink-0', active ? 'text-teal-300' : 'text-sidebar-foreground/60')} aria-hidden="true" />
      <span className="flex-1 truncate">{item.label}</span>
      {Boolean(item.badge) && (
        <span className="tabular rounded-full bg-teal px-1.5 py-0.5 text-[11px] font-semibold text-white">
          {item.badge}
        </span>
      )}
    </Link>
  )
}

function SidebarContent({
  role,
  fullName,
  email,
  unreadCount,
  pathname,
  locale,
  onNavigate,
}: {
  role: Role
  fullName: string
  email: string
  unreadCount: number
  pathname: string
  locale: Locale
  onNavigate?: () => void
}) {
  const dict = dictionary(locale)
  const { primary, admin } = navForRole(role, unreadCount, locale)
  const initials = fullName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')

  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="px-4 pt-5 pb-4">
        <Brand href="/dashboard" inverted />
      </div>

      <nav aria-label={dict.ui.mainNav} className="flex-1 space-y-1 overflow-y-auto px-3 pb-4">
        {primary.map((item) => (
          <NavLink key={item.href} item={item} active={isActive(pathname, item.href)} onNavigate={onNavigate} />
        ))}

        {admin.length > 0 && (
          <>
            <p className="flex items-center gap-2 px-3 pt-6 pb-2 text-[10px] font-semibold tracking-[0.16em] text-sidebar-foreground/45 uppercase">
              <ShieldCheck className="size-3" aria-hidden="true" />
              {dict.ui.authorityDesk}
            </p>
            {admin.map((item) => (
              <NavLink key={item.href} item={item} active={isActive(pathname, item.href)} onNavigate={onNavigate} />
            ))}
          </>
        )}
      </nav>

      <div className="border-t border-sidebar-border p-3">
        <LanguageSwitcher locale={locale} className="mb-3 opacity-90" />
        <div className="flex items-center gap-3 rounded-lg px-2 py-2">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-sidebar-accent font-heading text-xs font-semibold text-white">
            {initials || 'IP'}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-white">{fullName}</p>
            <p className="truncate text-xs text-sidebar-foreground/60">
              {isStaffRole(role) ? ROLE_LABELS[role] : ROLE_LABELS[role]}
            </p>
          </div>
        </div>
        <form action={signOutAction}>
          <button
            type="submit"
            className="mt-1 flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-sidebar-foreground/70 transition-colors hover:bg-sidebar-accent/60 hover:text-white"
          >
            <LogOut className="size-4" aria-hidden="true" />
            {dict.ui.signOut}
          </button>
        </form>
        <p className="mt-2 truncate px-3 text-[11px] text-sidebar-foreground/40">{email}</p>
      </div>
    </div>
  )
}

export function AppShell({
  role,
  fullName,
  email,
  unreadCount,
  locale = 'en',
  children,
}: {
  role: Role
  fullName: string
  email: string
  unreadCount: number
  locale?: Locale
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <div className="min-h-svh bg-background lg:grid lg:grid-cols-[16.5rem_1fr]">
      <aside className="sticky top-0 hidden h-svh lg:block">
        <SidebarContent
          role={role}
          fullName={fullName}
          email={email}
          unreadCount={unreadCount}
          pathname={pathname}
          locale={locale}
        />
      </aside>

      <div className="flex min-h-svh flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-card px-4 lg:hidden">
          <Link href="/dashboard" className="flex items-center gap-2" aria-label="InfraPulse">
            <BrandMark className="size-8" />
            <span className="font-heading text-sm font-semibold">InfraPulse</span>
          </Link>

          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger
              aria-label="Open navigation"
              className="inline-flex size-9 items-center justify-center rounded-lg border border-border text-foreground"
            >
              <Menu className="size-4" aria-hidden="true" />
            </SheetTrigger>
            <SheetContent side="left" className="w-72 border-none bg-sidebar p-0">
              <SheetTitle className="sr-only">Navigation</SheetTitle>
              <SidebarContent
                role={role}
                fullName={fullName}
                email={email}
                unreadCount={unreadCount}
                pathname={pathname}
                locale={locale}
                onNavigate={() => setMenuOpen(false)}
              />
            </SheetContent>
          </Sheet>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="mx-auto w-full max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  )
}
