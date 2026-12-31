'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'

export type AdminTab = { href: string; label: string }

export function AdminNav({ tabs }: { tabs: AdminTab[] }) {
  const pathname = usePathname()

  return (
    <nav aria-label="Authority desk" className="flex flex-wrap gap-1 border-b border-border pb-px">
      {tabs.map((tab) => {
        const active =
          tab.href === '/admin'
            ? pathname === '/admin'
            : pathname === tab.href || pathname.startsWith(`${tab.href}/`)
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              '-mb-px rounded-t-lg border-b-2 px-3.5 py-2 text-sm font-medium transition-colors',
              active
                ? 'border-brand text-foreground'
                : 'border-transparent text-muted-foreground hover:border-border hover:text-foreground',
            )}
          >
            {tab.label}
          </Link>
        )
      })}
    </nav>
  )
}
