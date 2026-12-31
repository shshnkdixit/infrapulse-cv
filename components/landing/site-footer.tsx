import Link from 'next/link'
import { Brand } from '@/components/brand'
import { CITY, STATE } from '@/lib/domain'

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-card">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
        <div className="space-y-4">
          <Brand />
          <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
            InfraPulse is a civic infrastructure monitoring platform for {CITY}, {STATE}. Citizens
            report road damage, AI checks the evidence, and every step from verification to repair
            stays on the record.
          </p>
        </div>

        <nav aria-label="Product" className="space-y-3 text-sm">
          <p className="text-[11px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">
            Citizens
          </p>
          <ul className="space-y-2">
            <li>
              <Link href="/signup" className="text-muted-foreground transition-colors hover:text-foreground">
                Create an account
              </Link>
            </li>
            <li>
              <Link href="/report" className="text-muted-foreground transition-colors hover:text-foreground">
                Report road damage
              </Link>
            </li>
            <li>
              <Link href="/map" className="text-muted-foreground transition-colors hover:text-foreground">
                Live complaint map
              </Link>
            </li>
          </ul>
        </nav>

        <nav aria-label="Authorities" className="space-y-3 text-sm">
          <p className="text-[11px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">
            Authorities
          </p>
          <ul className="space-y-2">
            <li>
              <Link href="/login" className="text-muted-foreground transition-colors hover:text-foreground">
                Officer sign in
              </Link>
            </li>
            <li>
              <Link href="#authorities" className="text-muted-foreground transition-colors hover:text-foreground">
                Review &amp; assignment tools
              </Link>
            </li>
            <li>
              <Link href="#capabilities" className="text-muted-foreground transition-colors hover:text-foreground">
                AI verification pipeline
              </Link>
            </li>
          </ul>
        </nav>
      </div>

      <div className="border-t border-border">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>{`© ${new Date().getFullYear()} InfraPulse · ${CITY}, ${STATE}`}</p>
          <p>Built for municipal, PWD, NHAI and development authority road networks.</p>
        </div>
      </div>
    </footer>
  )
}
