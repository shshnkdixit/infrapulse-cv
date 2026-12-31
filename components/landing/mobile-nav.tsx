'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowRight, LogIn, Menu } from 'lucide-react'
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet'

export type MobileNavLink = { href: string; label: string }

export function MobileNav({
  links,
  signedIn,
  labels,
}: {
  links: MobileNavLink[]
  signedIn: boolean
  labels: {
    open: string
    navigation: string
    signIn: string
    dashboard: string
    reportIssue: string
  }
}) {
  const [open, setOpen] = useState(false)

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        aria-label={labels.open}
        className="inline-flex size-9 items-center justify-center rounded-lg border border-border text-foreground transition-colors hover:bg-muted md:hidden"
      >
        <Menu className="size-4" aria-hidden="true" />
      </SheetTrigger>
      <SheetContent side="right" className="w-72 p-5">
        <SheetTitle className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
          {labels.navigation}
        </SheetTitle>

        <nav aria-label={labels.navigation} className="mt-4 flex flex-col gap-1">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setOpen(false)}
              className="rounded-lg px-3 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-muted"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="mt-4 flex flex-col gap-2 border-t border-border pt-4">
          {signedIn ? (
            <Link
              href="/dashboard"
              onClick={() => setOpen(false)}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-ink px-4 text-sm font-semibold text-white transition-colors hover:bg-ink-soft"
            >
              {labels.dashboard}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                onClick={() => setOpen(false)}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-border px-4 text-sm font-semibold text-foreground transition-colors hover:bg-muted"
              >
                <LogIn className="size-4" aria-hidden="true" />
                {labels.signIn}
              </Link>
              <Link
                href="/signup"
                onClick={() => setOpen(false)}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-ink px-4 text-sm font-semibold text-white transition-colors hover:bg-ink-soft"
              >
                {labels.reportIssue}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
