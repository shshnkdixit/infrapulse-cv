'use client'

import dynamic from 'next/dynamic'
import { useMemo, useState } from 'react'
import { Filter, MapPin } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { CategoryIcon } from '@/components/category-icon'
import {
  CATEGORIES,
  CATEGORY_LABELS,
  SEVERITIES,
  SEVERITY_LABELS,
  formatDate,
  type Category,
  type Severity,
} from '@/lib/domain'
import type { PublicMapReport } from '@/lib/types'
import { SEVERITY_COLORS } from '@/lib/map-colors'
import { cn } from '@/lib/utils'

const MapCanvas = dynamic(() => import('./map-canvas'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-muted text-sm text-muted-foreground">
      Loading the complaint map…
    </div>
  ),
})

type StatusFilter = 'all' | 'open' | 'resolved'

export function PublicMap({ reports }: { reports: PublicMapReport[] }) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('open')
  const [category, setCategory] = useState<Category | 'all'>('all')
  const [severity, setSeverity] = useState<Severity | 'all'>('all')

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

  return (
    <div className="grid gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
      <aside className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 shadow-[0_1px_2px_rgba(16,27,45,0.04)]">
        <div className="flex items-center justify-between">
          <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Filter className="size-4 text-muted-foreground" aria-hidden="true" />
            Filter complaints
          </p>
          {active && (
            <button
              type="button"
              onClick={reset}
              className="text-xs font-semibold text-brand hover:underline"
            >
              Reset
            </button>
          )}
        </div>

        <div>
          <p className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">Status</p>
          <div className="mt-2 flex gap-1.5">
            {(
              [
                { key: 'open', label: 'Open' },
                { key: 'resolved', label: 'Resolved' },
                { key: 'all', label: 'All' },
              ] as { key: StatusFilter; label: string }[]
            ).map((option) => (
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
              Damage type
            </span>
            <select
              value={category}
              onChange={(event) => setCategory(event.target.value as Category | 'all')}
              className="mt-1.5 h-10 w-full rounded-lg border border-input bg-transparent px-3 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <option value="all">All types</option>
              {CATEGORIES.map((item) => (
                <option key={item} value={item}>
                  {CATEGORY_LABELS[item]}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
              Severity
            </span>
            <select
              value={severity}
              onChange={(event) => setSeverity(event.target.value as Severity | 'all')}
              className="mt-1.5 h-10 w-full rounded-lg border border-input bg-transparent px-3 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <option value="all">All severities</option>
              {SEVERITIES.map((item) => (
                <option key={item} value={item}>
                  {SEVERITY_LABELS[item]}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex items-center justify-between rounded-lg bg-muted/60 px-3 py-2">
          <span className="text-xs text-muted-foreground">Matching complaints</span>
          <span className="tabular text-sm font-semibold text-foreground">{filtered.length}</span>
        </div>

        <ul className="flex items-center gap-3 text-[11px] text-muted-foreground">
          <li className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full" style={{ backgroundColor: SEVERITY_COLORS.critical }} />
            Critical
          </li>
          <li className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full" style={{ backgroundColor: SEVERITY_COLORS.high }} />
            High
          </li>
          <li className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full" style={{ backgroundColor: SEVERITY_COLORS.medium }} />
            Medium / Low
          </li>
          <li className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-slate-400" />
            Resolved
          </li>
        </ul>

        <div className="border-t border-border pt-3">
          <p className="mb-2 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
            Latest reports
          </p>
          {filtered.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">
              No complaints match these filters yet.
            </p>
          ) : (
            <ul className="max-h-80 space-y-1 overflow-y-auto pr-1">
              {filtered.slice(0, 30).map((report) => (
                <li
                  key={`${report.complaint_id}-${report.reported_at}`}
                  className="flex items-start gap-2.5 rounded-lg px-2 py-2 hover:bg-muted/60"
                >
                  <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md bg-brand/10 text-brand">
                    <CategoryIcon category={report.category as Category} className="size-3.5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-foreground">
                        {CATEGORY_LABELS[report.category as Category] ?? report.category}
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
        <MapCanvas reports={filtered} />
        <div className="pointer-events-none absolute right-3 bottom-3 z-[500] flex items-center gap-2 rounded-lg bg-card/95 px-3 py-2 text-[11px] font-medium text-muted-foreground shadow-sm ring-1 ring-border">
          <Badge variant="secondary" className="text-[10px]">
            Live
          </Badge>
          {filtered.length} plotted
        </div>
      </div>
    </div>
  )
}
