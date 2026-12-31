'use client'

import 'leaflet/dist/leaflet.css'
import { CircleMarker, MapContainer, Popup, TileLayer, useMap } from 'react-leaflet'
import { useEffect } from 'react'
import type { LatLngBoundsExpression } from 'leaflet'
import { CITY_CENTER, formatDate, type Category } from '@/lib/domain'
import {
  categoryLabel,
  dictionary,
  severityLabel,
  statusLabel,
  type Locale,
} from '@/lib/i18n'
import type { PublicMapReport } from '@/lib/types'
import { SEVERITY_COLORS } from '@/lib/map-colors'

function FitToReports({ reports }: { reports: PublicMapReport[] }) {
  const map = useMap()

  useEffect(() => {
    if (reports.length === 0) return
    if (reports.length === 1) {
      map.setView([reports[0].latitude, reports[0].longitude], 14)
      return
    }
    const bounds = reports.map((report) => [report.latitude, report.longitude]) as LatLngBoundsExpression
    map.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 })
  }, [map, reports])

  return null
}

export default function MapCanvas({
  reports,
  locale = 'en',
}: {
  reports: PublicMapReport[]
  locale?: Locale
}) {
  const copy = dictionary(locale).app.mapCanvas

  return (
    <MapContainer
      center={CITY_CENTER}
      zoom={12}
      scrollWheelZoom
      className="h-full w-full"
    >
      <TileLayer
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        maxZoom={19}
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      />
      <FitToReports reports={reports} />
      {reports.map((report) => {
        const resolved = report.status === 'resolved'
        const color = SEVERITY_COLORS[report.severity] ?? '#2563eb'
        return (
          <CircleMarker
            key={`${report.complaint_id}-${report.reported_at}`}
            center={[report.latitude, report.longitude]}
            radius={resolved ? 6 : 8}
            pathOptions={{
              color: resolved ? '#64748b' : '#ffffff',
              weight: resolved ? 1.5 : 2.5,
              fillColor: resolved ? '#94a3b8' : color,
              fillOpacity: resolved ? 0.55 : 0.92,
            }}
          >
            <Popup>
              <div className="min-w-44 space-y-1 font-sans">
                <p className="text-[11px] font-semibold tracking-wide text-neutral-500">
                  {report.complaint_id}
                </p>
                <p className="text-sm font-semibold text-neutral-900">
                  {categoryLabel(locale, report.category as Category)}
                </p>
                <p className="text-xs text-neutral-600">
                  {severityLabel(locale, report.severity)} {copy.severitySuffix} ·{' '}
                  {resolved ? copy.resolved : statusLabel(locale, report.status)}
                </p>
                <p className="text-xs text-neutral-600">
                  {report.address || report.landmark || copy.locationFallback}
                </p>
                <p className="text-[11px] text-neutral-500">
                  {report.authority_name ?? copy.authorityPending} · {formatDate(report.reported_at)}
                </p>
              </div>
            </Popup>
          </CircleMarker>
        )
      })}
    </MapContainer>
  )
}
