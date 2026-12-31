'use client'

import { useState } from 'react'
import Link from 'next/link'
import { LocateFixed, LoaderCircle, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  CATEGORIES,
  type Category,
  type ReportStatus,
  type Severity,
} from '@/lib/domain'
import {
  categoryLabel,
  dictionary,
  severityLabel,
  statusLabel,
  type Locale,
} from '@/lib/i18n'

type Hazard = {
  complaint_id: string
  category: Category
  severity: Severity
  status: ReportStatus
  latitude: number
  longitude: number
  address: string | null
  landmark: string | null
  reported_at: string
  resolved_at: string | null
  authority_name: string | null
  distance_m: number
}

const RADIUS_VALUES = [500, 2000, 5000]

export function NearbyHazards({ locale = 'en' }: { locale?: Locale }) {
  const copy = dictionary(locale).app.nearby
  const radiusLabels: Record<number, string> = {
    500: copy.km500,
    2000: copy.km2,
    5000: copy.km5,
  }
  const [hazards, setHazards] = useState<Hazard[] | null>(null)
  const [radius, setRadius] = useState(2000)
  const [category, setCategory] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const formatDistance = (meters: number) =>
    meters < 1000
      ? copy.awayM.replace('{distance}', String(Math.round(meters)))
      : copy.awayKm.replace('{distance}', (meters / 1000).toFixed(1))

  const lookup = (nextRadius = radius, nextCategory = category) => {
    if (!('geolocation' in navigator)) {
      setError(copy.geoUnsupported)
      return
    }
    setLoading(true)
    setError(null)
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const params = new URLSearchParams({
            lat: String(position.coords.latitude),
            lng: String(position.coords.longitude),
            radius: String(nextRadius),
          })
          if (nextCategory) params.set('category', nextCategory)
          const response = await fetch(`/api/hazards/nearby?${params.toString()}`)
          const data = await response.json()
          if (!response.ok) throw new Error(data.error ?? 'lookup failed')
          setHazards(data.hazards as Hazard[])
        } catch {
          setError(copy.loadError)
        } finally {
          setLoading(false)
        }
      },
      () => {
        setLoading(false)
        setError(copy.geoDenied)
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    )
  }

  const selectClass =
    'h-10 rounded-lg border border-border bg-card px-3 text-sm text-foreground focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/25 focus-visible:outline-none'

  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-xl">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <TriangleAlert className="size-4 text-warning" aria-hidden="true" />
            {copy.title}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{copy.description}</p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <label className="sr-only" htmlFor="hazard-radius">
            {copy.radius}
          </label>
          <select
            id="hazard-radius"
            className={selectClass}
            value={radius}
            onChange={(event) => {
              const value = Number(event.target.value)
              setRadius(value)
              if (hazards) lookup(value, category)
            }}
          >
            {RADIUS_VALUES.map((value) => (
              <option key={value} value={value}>
                {radiusLabels[value]}
              </option>
            ))}
          </select>
          <label className="sr-only" htmlFor="hazard-category">
            {copy.category}
          </label>
          <select
            id="hazard-category"
            className={selectClass}
            value={category}
            onChange={(event) => {
              setCategory(event.target.value)
              if (hazards) lookup(radius, event.target.value)
            }}
          >
            <option value="">{copy.allCategories}</option>
            {CATEGORIES.map((value) => (
              <option key={value} value={value}>
                {categoryLabel(locale, value)}
              </option>
            ))}
          </select>
          <Button onClick={() => lookup()} disabled={loading} className="h-10 rounded-lg text-sm">
            {loading ? (
              <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <LocateFixed className="size-4" aria-hidden="true" />
            )}
            {loading ? copy.locating : copy.find}
          </Button>
        </div>
      </div>

      <div aria-live="polite" className="mt-4">
        {error && <p className="text-sm text-critical">{error}</p>}
        {hazards && hazards.length === 0 && !error && (
          <p className="text-sm text-muted-foreground">{copy.none}</p>
        )}
        {hazards && hazards.length > 0 && (
          <ul className="divide-y divide-border text-sm">
            {hazards.map((hazard) => (
              <li key={hazard.complaint_id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div className="min-w-0">
                  <p className="font-medium text-foreground">
                    {categoryLabel(locale, hazard.category)} · {severityLabel(locale, hazard.severity)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatDistance(hazard.distance_m)}
                    {hazard.address ? ` · ${hazard.address}` : hazard.landmark ? ` · ${hazard.landmark}` : ''}
                    {hazard.authority_name ? ` · ${hazard.authority_name}` : ''}
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                  {statusLabel(locale, hazard.status)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <p className="mt-3 text-xs text-muted-foreground">
        {copy.onlyPublic}{' '}
        <Link href="/map" className="font-medium text-brand hover:underline">
          {copy.openMap}
        </Link>
      </p>
    </section>
  )
}
