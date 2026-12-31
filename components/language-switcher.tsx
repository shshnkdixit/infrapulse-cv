'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { LOCALES, type Locale } from '@/lib/i18n'
import { cn } from '@/lib/utils'

export function LanguageSwitcher({ locale, className }: { locale: Locale; className?: string }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()

  const choose = (code: Locale) => {
    if (code === locale) return
    document.cookie = `ip_lang=${code}; path=/; max-age=31536000; samesite=lax`
    startTransition(() => router.refresh())
  }

  return (
    <div
      role="group"
      aria-label="Language"
      className={cn('inline-flex items-center rounded-lg border border-border bg-card p-0.5', className)}
    >
      {LOCALES.map((item) => {
        const active = item.code === locale
        return (
          <button
            key={item.code}
            type="button"
            onClick={() => choose(item.code)}
            aria-pressed={active}
            disabled={pending}
            className={cn(
              'rounded-md px-2 py-1 text-xs font-semibold transition-colors',
              active ? 'bg-brand text-white' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {item.short}
          </button>
        )
      })}
    </div>
  )
}
