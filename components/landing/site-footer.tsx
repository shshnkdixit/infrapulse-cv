import Link from 'next/link'
import { Brand } from '@/components/brand'
import { CITY, STATE } from '@/lib/domain'
import { getDictionary } from '@/lib/i18n-server'

const linkClass = 'text-muted-foreground transition-colors hover:text-foreground'

export async function SiteFooter() {
  const { locale, dict } = await getDictionary()
  const copy = dict.footer

  return (
    <footer className="border-t border-border bg-card">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div className="space-y-4">
          <Brand />
          <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">{copy.about}</p>
        </div>

        <nav aria-label={copy.citizens} className="space-y-3 text-sm">
          <p className="text-[11px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">
            {copy.citizens}
          </p>
          <ul className="space-y-2">
            <li>
              <Link href="/signup" className={linkClass}>
                {copy.createAccount}
              </Link>
            </li>
            <li>
              <Link href="/report" className={linkClass}>
                {copy.reportDamage}
              </Link>
            </li>
            <li>
              <Link href="/map" className={linkClass}>
                {copy.liveMap}
              </Link>
            </li>
            <li>
              <Link href="/transparency" className={linkClass}>
                {dict.ui.transparency}
              </Link>
            </li>
          </ul>
        </nav>

        <nav aria-label={copy.authorities} className="space-y-3 text-sm">
          <p className="text-[11px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">
            {copy.authorities}
          </p>
          <ul className="space-y-2">
            <li>
              <Link href="/login" className={linkClass}>
                {copy.officerSignIn}
              </Link>
            </li>
            <li>
              <Link href="/#authorities" className={linkClass}>
                {copy.reviewTools}
              </Link>
            </li>
            <li>
              <Link href="/#capabilities" className={linkClass}>
                {copy.verification}
              </Link>
            </li>
          </ul>
        </nav>

        <nav aria-label={copy.platform} className="space-y-3 text-sm">
          <p className="text-[11px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">
            {copy.platform}
          </p>
          <ul className="space-y-2">
            <li>
              <Link href="/help" className={linkClass}>
                {copy.helpGuide}
              </Link>
            </li>
            <li>
              <Link href="/privacy" className={linkClass}>
                {copy.privacy}
              </Link>
            </li>
            <li>
              <Link href="/terms" className={linkClass}>
                {copy.terms}
              </Link>
            </li>
            <li>
              <Link href="/contact" className={linkClass}>
                {copy.contact}
              </Link>
            </li>
          </ul>
        </nav>
      </div>

      <div className="border-t border-border">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p lang={locale}>{`© ${new Date().getFullYear()} InfraPulse · ${CITY}, ${STATE}`}</p>
          <p>{copy.builtFor}</p>
        </div>
      </div>
    </footer>
  )
}
