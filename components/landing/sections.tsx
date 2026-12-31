import Image from 'next/image'
import Link from 'next/link'
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  Camera,
  Check,
  CircleDot,
  FileText,
  Fingerprint,
  Gauge,
  MapPinned,
  Radar,
  ScanLine,
  ShieldCheck,
  Siren,
  Wrench,
} from 'lucide-react'
import type { PublicStats } from '@/lib/types'
import { formatHours } from '@/lib/domain'
import type { Dictionary } from '@/lib/i18n'

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[11px] font-semibold tracking-[0.18em] text-brand uppercase">{children}</p>
  )
}

/* --------------------------------------------------------------------- hero */

export function Hero({ stats, dict }: { stats: PublicStats | null; dict: Dictionary }) {
  const hasLiveData = Boolean(stats && stats.total_reports > 0)
  const copy = dict.landing.hero

  return (
    <section className="relative overflow-hidden border-b border-border bg-card">
      <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-4 py-14 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:py-20">
        <div className="max-w-xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-3 py-1.5">
            <span className="relative flex size-2" aria-hidden="true">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-teal opacity-60" />
              <span className="relative inline-flex size-2 rounded-full bg-teal" />
            </span>
            <span className="text-xs font-medium text-muted-foreground">{copy.badge}</span>
          </div>

          <h1 className="mt-6 font-heading text-4xl leading-[1.05] font-semibold text-ink sm:text-5xl lg:text-[3.4rem]">
            {copy.titleLead}
            <span className="block text-brand">{copy.titleAccent}</span>
          </h1>

          <p className="mt-5 text-base leading-relaxed text-muted-foreground sm:text-lg">
            {copy.lead}
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link
              href="/signup"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-ink px-6 text-sm font-semibold text-white transition-colors hover:bg-ink-soft"
            >
              {copy.ctaReport}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <Link
              href="/map"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-border bg-background px-6 text-sm font-semibold text-foreground transition-colors hover:bg-muted"
            >
              <MapPinned className="size-4 text-brand" aria-hidden="true" />
              {copy.ctaMap}
            </Link>
          </div>

          <dl className="mt-10 grid max-w-md grid-cols-3 gap-6 border-t border-border pt-6">
            <div>
              <dt className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                {copy.statTypes}
              </dt>
              <dd className="tabular mt-1 font-heading text-2xl font-semibold text-ink">8</dd>
            </div>
            <div>
              <dt className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                {copy.statStages}
              </dt>
              <dd className="tabular mt-1 font-heading text-2xl font-semibold text-ink">9</dd>
            </div>
            <div>
              <dt className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                {copy.statResolution}
              </dt>
              <dd className="tabular mt-1 font-heading text-2xl font-semibold text-ink">
                {hasLiveData ? formatHours(stats?.avg_resolution_hours) : '—'}
              </dd>
            </div>
          </dl>
        </div>

        <div className="relative">
          <div className="relative aspect-[4/5] overflow-hidden rounded-2xl border border-border bg-muted sm:aspect-[5/4] lg:aspect-[4/5]">
            <Image
              src="/images/kanpur-road.webp"
              alt={copy.imageAlt}
              fill
              priority
              sizes="(min-width: 1024px) 520px, 100vw"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/25 to-transparent" />

            <div className="absolute inset-x-4 bottom-4 rounded-xl border border-white/15 bg-ink/70 p-4 backdrop-blur-md sm:inset-x-5 sm:bottom-5">
              <div className="flex items-center justify-between gap-3">
                <p className="font-mono text-[11px] tracking-wide text-white/70">{copy.cardKicker}</p>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-teal/20 px-2 py-0.5 text-[11px] font-medium text-teal-100 ring-1 ring-teal/40 ring-inset">
                  <BadgeCheck className="size-3" aria-hidden="true" />
                  {copy.cardBadge}
                </span>
              </div>
              <p className="mt-2 text-sm font-semibold text-white">{copy.cardTitle}</p>
              <ol className="mt-3 flex items-center gap-1.5" aria-label={copy.cardProgressLabel}>
                {copy.cardSteps.map((step, index) => (
                  <li key={step} className="flex flex-1 flex-col gap-1.5">
                    <span
                      className={`h-1 rounded-full ${index < 4 ? 'bg-teal' : 'bg-white/25'}`}
                      aria-hidden="true"
                    />
                    <span className="truncate text-[10px] text-white/60">{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>

          <div className="absolute -top-3 -right-2 hidden items-center gap-2 rounded-xl border border-border bg-card px-3.5 py-2.5 shadow-[0_16px_40px_-24px_rgba(16,27,45,0.5)] sm:flex lg:-right-6">
            <span className="flex size-8 items-center justify-center rounded-lg bg-brand/10 text-brand">
              <ScanLine className="size-4" aria-hidden="true" />
            </span>
            <div className="leading-tight">
              <p className="text-xs font-semibold text-foreground">{copy.screenTitle}</p>
              <p className="text-[11px] text-muted-foreground">{copy.screenDetail}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ problem */

const PROBLEM_ICONS = [Building2, Fingerprint, Gauge]

export function Problem({ dict }: { dict: Dictionary }) {
  const copy = dict.landing.problem

  return (
    <section className="border-b border-border bg-background">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:py-20">
        <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-border">
          <Image
            src="/images/road-repair.webp"
            alt={copy.imageAlt}
            fill
            sizes="(min-width: 1024px) 460px, 100vw"
            className="object-cover"
          />
        </div>

        <div className="max-w-xl">
          <Eyebrow>{copy.eyebrow}</Eyebrow>
          <h2 className="mt-3 text-3xl font-semibold text-ink sm:text-4xl">{copy.title}</h2>
          <p className="mt-4 text-base leading-relaxed text-muted-foreground">{copy.lead}</p>

          <ul className="mt-8 space-y-4">
            {copy.items.map((item, index) => {
              const Icon = PROBLEM_ICONS[index] ?? Building2
              return (
                <li key={item.title} className="flex gap-3.5">
                  <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand">
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-foreground">{item.title}</p>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{item.body}</p>
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      </div>
    </section>
  )
}

/* -------------------------------------------------------------- how it works */

const STEP_ICONS = [Camera, ScanLine, Building2, Wrench]

export function HowItWorks({ dict }: { dict: Dictionary }) {
  const copy = dict.landing.how

  return (
    <section id="how-it-works" className="border-b border-border bg-card">
      <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
        <div className="max-w-2xl">
          <Eyebrow>{copy.eyebrow}</Eyebrow>
          <h2 className="mt-3 text-3xl font-semibold text-ink sm:text-4xl">{copy.title}</h2>
        </div>

        <ol className="mt-12 grid gap-px overflow-hidden rounded-2xl border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
          {copy.steps.map((step, index) => {
            const Icon = STEP_ICONS[index] ?? Camera
            return (
              <li key={step.title} className="flex flex-col gap-4 bg-card p-6">
                <div className="flex items-center justify-between">
                  <span className="flex size-10 items-center justify-center rounded-xl bg-ink text-white">
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <span className="tabular font-mono text-xs text-muted-foreground">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                </div>
                <h3 className="text-base font-semibold text-ink">{step.title}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{step.body}</p>
              </li>
            )
          })}
        </ol>
      </div>
    </section>
  )
}

/* -------------------------------------------------------------- capabilities */

const CAPABILITY_ICONS = [Radar, ShieldCheck, MapPinned, FileText, Siren, CircleDot]

export function Capabilities({ dict }: { dict: Dictionary }) {
  const copy = dict.landing.capabilities

  return (
    <section id="capabilities" className="border-b border-border bg-background">
      <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <Eyebrow>{copy.eyebrow}</Eyebrow>
            <h2 className="mt-3 text-3xl font-semibold text-ink sm:text-4xl">{copy.title}</h2>
          </div>
          <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">{copy.lead}</p>
        </div>

        <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {copy.items.map((cap, index) => {
            const Icon = CAPABILITY_ICONS[index] ?? Radar
            return (
              <article
                key={cap.title}
                className="group rounded-2xl border border-border bg-card p-6 transition-colors hover:border-brand/40"
              >
                <span className="flex size-10 items-center justify-center rounded-xl bg-brand/10 text-brand transition-colors group-hover:bg-brand group-hover:text-white">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <h3 className="mt-5 text-base font-semibold text-ink">{cap.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{cap.body}</p>
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}

/* --------------------------------------------------------------- authorities */

export function Authorities({ dict }: { dict: Dictionary }) {
  const copy = dict.landing.authorities

  return (
    <section id="authorities" className="bg-ink text-white">
      <div className="mx-auto grid w-full max-w-6xl gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[1fr_1fr] lg:items-center lg:py-20">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.18em] text-teal-300 uppercase">
            {copy.eyebrow}
          </p>
          <h2 className="mt-3 text-3xl font-semibold sm:text-4xl">{copy.title}</h2>
          <p className="mt-4 max-w-lg text-base leading-relaxed text-white/70">{copy.lead}</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link
              href="/login"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-white px-5 text-sm font-semibold text-ink transition-colors hover:bg-white/90"
            >
              {copy.ctaSignIn}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <Link
              href="/signup"
              className="inline-flex h-11 items-center justify-center rounded-xl border border-white/20 px-5 text-sm font-semibold text-white transition-colors hover:bg-white/10"
            >
              {copy.ctaSignup}
            </Link>
          </div>
        </div>

        <ul className="space-y-3">
          {copy.features.map((feature) => (
            <li
              key={feature}
              className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm"
            >
              <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-teal/20 text-teal-300">
                <Check className="size-3.5" aria-hidden="true" />
              </span>
              <span className="text-sm leading-relaxed text-white/85">{feature}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------- closing */

export function ClosingCta({ dict }: { dict: Dictionary }) {
  const copy = dict.landing.closing

  return (
    <section className="border-b border-border bg-card">
      <div className="mx-auto flex w-full max-w-6xl flex-col items-start gap-6 px-4 py-14 sm:px-6 md:flex-row md:items-center md:justify-between">
        <div className="max-w-xl">
          <h2 className="text-2xl font-semibold text-ink sm:text-3xl">{copy.title}</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{copy.lead}</p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Link
            href="/signup"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-brand px-5 text-sm font-semibold text-white transition-colors hover:bg-brand/90"
          >
            {copy.ctaStart}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
          <Link
            href="/map"
            className="inline-flex h-11 items-center justify-center rounded-xl border border-border px-5 text-sm font-semibold text-foreground transition-colors hover:bg-muted"
          >
            {copy.ctaMap}
          </Link>
        </div>
      </div>
    </section>
  )
}
