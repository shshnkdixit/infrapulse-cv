'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { LOCALES, type Locale } from '@/lib/i18n'
import { cn } from '@/lib/utils'

export function LanguageSwitcher({
  locale,
  className,
  label = 'Language',
}: {
  locale: Locale
  className?: string
  label?: string
}) {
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
      aria-label={label}
      className={cn('inline-flex items-center rounded-lg border border-border bg-card p-0.5', className)}
    >
      {LOCALES.map((item) => {
        const active = item.code === locale
        return (
          <button
            key={item.code}
            type="button"
            lang={item.code}
            onClick={() => choose(item.code)}
            aria-pressed={active}
            aria-label={item.label}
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
