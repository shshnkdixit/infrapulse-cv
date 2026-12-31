'use client'

import dynamic from 'next/dynamic'
import { useMemo, useState } from 'react'
import { Filter, MapPin } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { CategoryIcon } from '@/components/category-icon'
import {
  CATEGORIES,
  SEVERITIES,
  formatDate,
  type Category,
  type Severity,
} from '@/lib/domain'
import { categoryLabel, dictionary, severityLabel, type Locale } from '@/lib/i18n'
import type { PublicMapReport } from '@/lib/types'
import { SEVERITY_COLORS } from '@/lib/map-colors'
import { cn } from '@/lib/utils'

type StatusFilter = 'all' | 'open' | 'resolved'

export function PublicMap({ reports, locale = 'en' }: { reports: PublicMapReport[]; locale?: Locale }) {
  const copy = dictionary(locale).app.publicMap
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('open')
  const [category, setCategory] = useState<Category | 'all'>('all')
  const [severity, setSeverity] = useState<Severity | 'all'>('all')

  const MapCanvas = useMemo(
    () =>
      dynamic(() => import('./map-canvas'), {
        ssr: false,
        loading: () => (
          <div className="flex h-full w-full items-center justify-center bg-muted text-sm text-muted-foreground">
            {copy.loading}
          </div>
        ),
      }),
    [copy.loading],
  )

  const filtered = useMemo(() => {
    return reports.filter((report) => {
      if (statusFilter === 'open' && report.status === 'resolved') return false
      if (statusFilter === 'resolved' && report.status !== 'resolved') return false
      if (category !== 'all' && report.category !== category) return false
      if (severity !== 'all' && report.severity !== severity) return false
      return true
    })
  }, [reports, statusFilter, category, severity])

  const active = filtered.length !== reports.length

  function reset() {
    setStatusFilter('all')
    setCategory('all')
    setSeverity('all')
  }

  const statusOptions: { key: StatusFilter; label: string }[] = [
    { key: 'open', label: copy.statusOpen },
    { key: 'resolved', label: copy.statusResolved },
    { key: 'all', label: copy.statusAll },
  ]

  return (
    <div className="grid gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
      <aside className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 shadow-[0_1px_2px_rgba(16,27,45,0.04)]">
        <div className="flex items-center justify-between">
          <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Filter className="size-4 text-muted-foreground" aria-hidden="true" />
            {copy.filter}
          </p>
          {active && (
            <button
              type="button"
              onClick={reset}
              className="text-xs font-semibold text-brand hover:underline"
            >
              {copy.reset}
            </button>
          )}
        </div>

        <div role="group" aria-label={copy.statusAria}>
          <p className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">{copy.status}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {statusOptions.map((option) => (
              <button
                key={option.key}
                type="button"
                onClick={() => setStatusFilter(option.key)}
                aria-pressed={statusFilter === option.key}
                className={cn(
                  'rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors',
                  statusFilter === option.key
                    ? 'border-ink bg-ink text-white'
                    : 'border-border text-muted-foreground hover:border-ink/30 hover:text-foreground',
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
          <label className="block">
            <span className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
              {copy.damageType}
            </span>
            <select
              value={category}
              onChange={(event) => setCategory(event.target.value as Category | 'all')}
              className="mt-1.5 h-10 w-full rounded-lg border border-input bg-transparent px-3 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <option value="all">{copy.allTypes}</option>
              {CATEGORIES.map((item) => (
                <option key={item} value={item}>
                  {categoryLabel(locale, item)}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
              {copy.severity}
            </span>
            <select
              value={severity}
              onChange={(event) => setSeverity(event.target.value as Severity | 'all')}
              className="mt-1.5 h-10 w-full rounded-lg border border-input bg-transparent px-3 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <option value="all">{copy.allSeverities}</option>
              {SEVERITIES.map((item) => (
                <option key={item} value={item}>
                  {severityLabel(locale, item)}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex items-center justify-between rounded-lg bg-muted/60 px-3 py-2">
          <span className="text-xs text-muted-foreground">{copy.matching}</span>
          <span className="tabular text-sm font-semibold text-foreground">{filtered.length}</span>
        </div>

        <ul className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
          <li className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full" style={{ backgroundColor: SEVERITY_COLORS.critical }} aria-hidden="true" />
            {copy.critical}
          </li>
          <li className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full" style={{ backgroundColor: SEVERITY_COLORS.high }} aria-hidden="true" />
            {copy.high}
          </li>
          <li className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full" style={{ backgroundColor: SEVERITY_COLORS.medium }} aria-hidden="true" />
            {copy.mediumLow}
          </li>
          <li className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-slate-400" aria-hidden="true" />
            {copy.resolved}
          </li>
        </ul>

        <div className="border-t border-border pt-3">
          <p className="mb-2 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
            {copy.latest}
          </p>
          {filtered.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">{copy.empty}</p>
          ) : (
            <ul className="max-h-80 space-y-1 overflow-y-auto pr-1">
              {filtered.slice(0, 30).map((report) => (
                <li
                  key={`${report.complaint_id}-${report.reported_at}`}
                  className="flex items-start gap-2.5 rounded-lg px-2 py-2 hover:bg-muted/60"
                >
                  <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md bg-brand/10 text-brand">
                    <CategoryIcon category={report.category} className="size-3.5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-foreground">
                        {categoryLabel(locale, report.category)}
                      </span>
                      <span className="tabular shrink-0 text-[10px] text-muted-foreground">
                        {formatDate(report.reported_at)}
                      </span>
                    </span>
                    <span className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-muted-foreground">
                      <MapPin className="size-3 shrink-0" aria-hidden="true" />
                      {report.address || report.landmark || `${report.latitude.toFixed(3)}, ${report.longitude.toFixed(3)}`}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>

      <div className="relative h-[60vh] min-h-[420px] overflow-hidden rounded-xl border border-border bg-muted shadow-[0_1px_2px_rgba(16,27,45,0.04)] lg:h-[calc(100vh-14rem)]">
        <MapCanvas reports={filtered} locale={locale} />
        <div className="pointer-events-none absolute right-3 bottom-3 z-[500] flex items-center gap-2 rounded-lg bg-card/95 px-3 py-2 text-[11px] font-medium text-muted-foreground shadow-sm ring-1 ring-border">
          <Badge variant="secondary" className="text-[10px]">
            {copy.live}
          </Badge>
          {copy.plotted.replace('{count}', String(filtered.length))}
        </div>
      </div>
    </div>
  )
}
