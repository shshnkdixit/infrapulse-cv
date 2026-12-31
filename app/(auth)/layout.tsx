import type { Metadata } from 'next'
import Link from 'next/link'
import { BadgeCheck, Building2, ScanLine } from 'lucide-react'
import { Brand } from '@/components/brand'
import { getDictionary } from '@/lib/i18n-server'

export const metadata: Metadata = {
  robots: { index: false, follow: false },
}

const POINT_ICONS = [ScanLine, Building2, BadgeCheck]

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const { locale, dict } = await getDictionary()
  const copy = dict.app.auth.layout

  return (
    <div lang={locale} className="grid min-h-svh lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-ink p-10 lg:flex">
        <Brand inverted />

        <div className="max-w-md">
          <p className="text-[11px] font-semibold tracking-[0.18em] text-teal-300 uppercase">
            {copy.location}
          </p>
          <h1 className="mt-4 font-heading text-4xl leading-[1.1] font-semibold text-white">
            {copy.headlineLead}
            <span className="block text-[#7aa7f8]">{copy.headlineAccent}</span>
          </h1>
          <ul className="mt-10 space-y-6">
            {copy.points.map((point, index) => {
              const Icon = POINT_ICONS[index] ?? ScanLine
              return (
                <li key={point.title} className="flex gap-4">
                  <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-teal-300">
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-white">{point.title}</p>
                    <p className="mt-1 text-sm leading-relaxed text-white/60">{point.body}</p>
                  </div>
                </li>
              )
            })}
          </ul>
        </div>

        <p className="text-xs text-white/45">{copy.footer}</p>
      </aside>

      <main id="main-content" className="flex flex-col">
        <div className="flex items-center justify-between px-6 py-5 lg:hidden">
          <Brand />
          <Link href="/" className="text-sm font-medium text-muted-foreground hover:text-foreground">
            {copy.backToSite}
          </Link>
        </div>
        <div className="flex flex-1 items-center justify-center px-6 py-10 sm:px-10">
          <div className="w-full max-w-sm">{children}</div>
        </div>
        <div className="hidden justify-end px-10 pb-6 lg:flex">
          <Link href="/" className="text-sm font-medium text-muted-foreground hover:text-foreground">
            {copy.backToSite}
          </Link>
        </div>
      </main>
    </div>
  )
}
