'use client'

import { useState } from 'react'
import Link from 'next/link'
import { LocateFixed, LoaderCircle, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { CATEGORIES, CATEGORY_LABELS, SEVERITY_LABELS, STATUS_META, type Category, type ReportStatus, type Severity } from '@/lib/domain'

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

const RADIUS_OPTIONS = [
  { label: '500 m', value: 500 },
  { label: '2 km', value: 2000 },
  { label: '5 km', value: 5000 },
]

function formatDistance(meters: number) {
  return meters < 1000 ? `${Math.round(meters)} m away` : `${(meters / 1000).toFixed(1)} km away`
}

export function NearbyHazards() {
  const [hazards, setHazards] = useState<Hazard[] | null>(null)
  const [radius, setRadius] = useState(2000)
  const [category, setCategory] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const lookup = (nextRadius = radius, nextCategory = category) => {
    if (!('geolocation' in navigator)) {
      setError('This browser does not support location access. You can still browse hazards on the map.')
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
          setError('Could not load nearby hazards right now. Try again in a moment.')
        } finally {
          setLoading(false)
        }
      },
      () => {
        setLoading(false)
        setError('Location permission was not granted. Allow location access to see hazards near you.')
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
            Hazards near you
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            Share your location to list verified road hazards around you with their severity and repair status. Location is
            only used for this lookup and is never stored.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <label className="sr-only" htmlFor="hazard-radius">Radius</label>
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
            {RADIUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
          <label className="sr-only" htmlFor="hazard-category">Category</label>
          <select
            id="hazard-category"
            className={selectClass}
            value={category}
            onChange={(event) => {
              setCategory(event.target.value)
              if (hazards) lookup(radius, event.target.value)
            }}
          >
            <option value="">All categories</option>
            {CATEGORIES.map((value) => (
              <option key={value} value={value}>{CATEGORY_LABELS[value]}</option>
            ))}
          </select>
          <Button onClick={() => lookup()} disabled={loading} className="h-10 rounded-lg text-sm">
            {loading ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <LocateFixed className="size-4" aria-hidden="true" />}
            {loading ? 'Locating…' : 'Find nearby hazards'}
          </Button>
        </div>
      </div>

      <div aria-live="polite" className="mt-4">
        {error && <p className="text-sm text-critical">{error}</p>}
        {hazards && hazards.length === 0 && !error && (
          <p className="text-sm text-muted-foreground">No public hazards were reported inside this radius.</p>
        )}
        {hazards && hazards.length > 0 && (
          <ul className="divide-y divide-border text-sm">
            {hazards.map((hazard) => (
              <li key={hazard.complaint_id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div className="min-w-0">
                  <p className="font-medium text-foreground">
                    {CATEGORY_LABELS[hazard.category]} · {SEVERITY_LABELS[hazard.severity]}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatDistance(hazard.distance_m)}
                    {hazard.address ? ` · ${hazard.address}` : hazard.landmark ? ` · ${hazard.landmark}` : ''}
                    {hazard.authority_name ? ` · ${hazard.authority_name}` : ''}
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                  {STATUS_META[hazard.status]?.label ?? hazard.status}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <p className="mt-3 text-xs text-muted-foreground">
        Showing public complaints only. <Link href="/map" className="font-medium text-brand hover:underline">Open the full map</Link>
      </p>
    </section>
  )
}
