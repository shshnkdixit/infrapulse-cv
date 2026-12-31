import Link from 'next/link'
import { cn } from '@/lib/utils'

export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex size-9 items-center justify-center rounded-xl bg-ink ring-1 ring-ink/10',
        className,
      )}
      aria-hidden="true"
    >
      <svg viewBox="0 0 64 64" className="size-5" fill="none">
        <path
          d="M6 40h11l6-17 8 27 7-20 5 10h15"
          stroke="#4F86F7"
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="52" cy="40" r="4.5" fill="#14B8A6" />
      </svg>
    </span>
  )
}

export function Brand({
  href = '/',
  inverted = false,
  className,
}: {
  href?: string
  inverted?: boolean
  className?: string
}) {
  return (
    <Link
      href={href}
      className={cn('group inline-flex items-center gap-2.5', className)}
      aria-label="InfraPulse home"
    >
      <BrandMark className={inverted ? 'bg-white/10 ring-white/20' : undefined} />
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            'font-heading text-[15px] font-semibold tracking-tight',
            inverted ? 'text-white' : 'text-foreground',
          )}
        >
          InfraPulse
        </span>
        <span
          className={cn(
            'mt-0.5 text-[10px] font-medium tracking-[0.16em] uppercase',
            inverted ? 'text-white/55' : 'text-muted-foreground',
          )}
        >
          Kanpur
        </span>
      </span>
    </Link>
  )
}
