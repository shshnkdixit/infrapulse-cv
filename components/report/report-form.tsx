'use client'

import { useActionState, useEffect, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Crosshair, ImagePlus, LoaderCircle, MapPin, ShieldCheck, Trash2, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { CategoryIcon } from '@/components/category-icon'
import { Field } from '@/components/layout-kit'
import { createReportAction } from '@/lib/actions/reports'
import { initialFormState } from '@/lib/forms'
import {
  CATEGORIES,
  CATEGORY_HINTS,
  CATEGORY_LABELS,
  EVIDENCE_MIME_TYPES,
  MAX_EVIDENCE_BYTES,
  SEVERITIES,
  SEVERITY_HINTS,
  SEVERITY_LABELS,
  type Category,
  type Severity,
} from '@/lib/domain'
import { cn } from '@/lib/utils'

const MAX_PHOTOS = 3

type PhotoDraft = {
  id: string
  file: File
  preview: string
  source: 'camera' | 'gallery'
  capturedAt: string | null
  gpsLat: number | null
  gpsLng: number | null
}

type SegmentOption = { id: string; name: string; road_code: string | null }

export function ReportForm({ segments }: { segments: SegmentOption[] }) {
  const router = useRouter()
  const [state, formAction, actionPending] = useActionState(createReportAction, initialFormState)
  const [isSubmitting, startTransition] = useTransition()

  const [category, setCategory] = useState<Category | ''>('')
  const [severity, setSeverity] = useState<Severity>('medium')
  const [description, setDescription] = useState('')
  const [address, setAddress] = useState('')
  const [landmark, setLandmark] = useState('')
  const [segmentId, setSegmentId] = useState('')
  const [isPublic, setIsPublic] = useState(true)
  const [latitude, setLatitude] = useState('')
  const [longitude, setLongitude] = useState('')
  const [accuracy, setAccuracy] = useState<number | null>(null)
  const [locating, setLocating] = useState(false)
  const [locationMessage, setLocationMessage] = useState<string | null>(null)
  const [photos, setPhotos] = useState<PhotoDraft[]>([])
  const [photoError, setPhotoError] = useState<string | null>(null)
  const [localErrors, setLocalErrors] = useState<Record<string, string>>({})

  const cameraInputRef = useRef<HTMLInputElement>(null)
  const galleryInputRef = useRef<HTMLInputElement>(null)
  const previewsRef = useRef<string[]>([])

  useEffect(() => {
    return () => {
      previewsRef.current.forEach((url) => URL.revokeObjectURL(url))
    }
  }, [])

  useEffect(() => {
    if (state.status === 'success' && state.redirectTo) {
      router.push(state.redirectTo)
      router.refresh()
    }
  }, [state, router])

  const fieldErrors = { ...localErrors, ...(state.fieldErrors ?? {}) }
  const busy = actionPending || isSubmitting

  function addFiles(fileList: FileList | null, source: 'camera' | 'gallery') {
    if (!fileList || fileList.length === 0) return
    setPhotoError(null)

    const incoming = Array.from(fileList)
    const accepted: PhotoDraft[] = []
    let rejected: string | null = null

    for (const file of incoming) {
      if (photos.length + accepted.length >= MAX_PHOTOS) {
        rejected = `You can attach up to ${MAX_PHOTOS} photos.`
        break
      }
      if (!(EVIDENCE_MIME_TYPES as readonly string[]).includes(file.type.toLowerCase())) {
        rejected = 'Only JPEG, PNG, WebP or HEIC photos are accepted.'
        continue
      }
      if (file.size > MAX_EVIDENCE_BYTES) {
        rejected = 'Each photo must be 10 MB or smaller.'
        continue
      }

      const preview = URL.createObjectURL(file)
      previewsRef.current.push(preview)
      accepted.push({
        id: `${file.name}-${file.size}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        preview,
        source,
        capturedAt: source === 'camera' ? new Date().toISOString() : null,
        gpsLat: latitude ? Number(latitude) : null,
        gpsLng: longitude ? Number(longitude) : null,
      })
    }

    if (accepted.length > 0) setPhotos((current) => [...current, ...accepted])
    if (rejected) setPhotoError(rejected)
  }

  function removePhoto(id: string) {
    setPhotos((current) => {
      const target = current.find((photo) => photo.id === id)
      if (target) {
        URL.revokeObjectURL(target.preview)
        previewsRef.current = previewsRef.current.filter((url) => url !== target.preview)
      }
      return current.filter((photo) => photo.id !== id)
    })
  }

  function captureLocation() {
    if (!('geolocation' in navigator)) {
      setLocationMessage('This browser does not support location capture. Enter the coordinates manually.')
      return
    }

    setLocating(true)
    setLocationMessage(null)

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLatitude(position.coords.latitude.toFixed(6))
        setLongitude(position.coords.longitude.toFixed(6))
        setAccuracy(Math.round(position.coords.accuracy))
        setLocating(false)
        setLocationMessage(
          `Location captured with about ${Math.round(position.coords.accuracy)} m accuracy.`,
        )
      },
      (error) => {
        setLocating(false)
        setLocationMessage(
          error.code === error.PERMISSION_DENIED
            ? 'Location permission was denied. Allow access or type the coordinates below.'
            : 'Could not get a precise fix. Try again outdoors or enter the coordinates manually.',
        )
      },
      { enableHighAccuracy: true, timeout: 12_000, maximumAge: 0 },
    )
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const errors: Record<string, string> = {}
    if (!category) errors.category = 'Choose the type of damage.'
    if (description.trim().length < 10) {
      errors.description = 'Describe the damage in at least 10 characters.'
    }
    if (photos.length === 0) errors.photos = 'Add at least one photo of the damage.'

    const lat = Number(latitude)
    const lng = Number(longitude)
    if (!latitude || !longitude || Number.isNaN(lat) || Number.isNaN(lng)) {
      errors.latitude = 'Capture or enter the location of the damage.'
    } else if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      errors.latitude = 'Coordinates are out of range.'
    }

    setLocalErrors(errors)
    if (Object.keys(errors).length > 0) return

    const formData = new FormData()
    formData.set('category', category)
    formData.set('severity', severity)
    formData.set('description', description.trim())
    formData.set('latitude', String(lat))
    formData.set('longitude', String(lng))
    if (accuracy !== null) formData.set('accuracy', String(accuracy))
    formData.set('address', address.trim())
    formData.set('landmark', landmark.trim())
    formData.set('roadSegmentId', segmentId)
    if (isPublic) formData.set('isPublic', 'on')

    photos.forEach((photo) => formData.append('photos', photo.file, photo.file.name))
    formData.set(
      'evidenceMeta',
      JSON.stringify(
        photos.map((photo) => ({
          capturedAt: photo.capturedAt,
          source: photo.source,
          gpsLat: photo.gpsLat,
          gpsLng: photo.gpsLng,
        })),
      ),
    )

    startTransition(() => {
      formAction(formData)
    })
  }

  return (
    <form onSubmit={handleSubmit} noValidate aria-busy={busy} className="space-y-5">
      {(state.status === 'error' && state.message) || Object.keys(fieldErrors).length > 0 ? (
        <div
          role="alert"
          className="flex gap-3 rounded-xl border border-critical/25 bg-critical/5 px-4 py-3 text-sm text-critical"
        >
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p>{state.message ?? 'Please fix the highlighted fields and submit again.'}</p>
        </div>
      ) : null}

      {/* Photographs */}
      <Section
        step="01"
        title="Photograph the damage"
        description={`Up to ${MAX_PHOTOS} photos. Capture directly in the app when you can — the timestamp and location are recorded for verification.`}
      >
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="sr-only"
          onChange={(event) => {
            addFiles(event.target.files, 'camera')
            event.target.value = ''
          }}
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/heic"
          multiple
          className="sr-only"
          onChange={(event) => {
            addFiles(event.target.files, 'gallery')
            event.target.value = ''
          }}
        />

        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => cameraInputRef.current?.click()}
            disabled={photos.length >= MAX_PHOTOS}
            className="flex items-center gap-3 rounded-xl border border-dashed border-border bg-muted/40 px-4 py-4 text-left transition-colors hover:border-brand hover:bg-brand/5 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand">
              <ImagePlus className="size-5" aria-hidden="true" />
            </span>
            <span>
              <span className="block text-sm font-semibold text-foreground">Take a photo</span>
              <span className="block text-xs text-muted-foreground">Opens the rear camera with GPS</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => galleryInputRef.current?.click()}
            disabled={photos.length >= MAX_PHOTOS}
            className="flex items-center gap-3 rounded-xl border border-dashed border-border bg-muted/40 px-4 py-4 text-left transition-colors hover:border-brand hover:bg-brand/5 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-teal/10 text-teal">
              <ImagePlus className="size-5" aria-hidden="true" />
            </span>
            <span>
              <span className="block text-sm font-semibold text-foreground">Choose from gallery</span>
              <span className="block text-xs text-muted-foreground">Existing photos on this device</span>
            </span>
          </button>
        </div>

        {photos.length > 0 && (
          <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {photos.map((photo) => (
              <li
                key={photo.id}
                className="group relative overflow-hidden rounded-xl border border-border bg-muted"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo.preview}
                  alt={`Evidence preview: ${photo.file.name}`}
                  className="aspect-4/3 w-full object-cover"
                />
                <span className="absolute top-2 left-2 rounded-full bg-ink/80 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-white uppercase">
                  {photo.source === 'camera' ? 'Camera' : 'Gallery'}
                </span>
                <button
                  type="button"
                  onClick={() => removePhoto(photo.id)}
                  aria-label={`Remove ${photo.file.name}`}
                  className="absolute top-2 right-2 inline-flex size-7 items-center justify-center rounded-full bg-ink/80 text-white transition-colors hover:bg-critical"
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}

        {photoError && (
          <p className="mt-3 text-xs font-medium text-critical" role="alert">
            {photoError}
          </p>
        )}
        {fieldErrors.photos && (
          <p className="mt-3 text-xs font-medium text-critical" role="alert">
            {fieldErrors.photos}
          </p>
        )}
      </Section>

      {/* Category + severity */}
      <Section
        step="02"
        title="What is wrong with the road?"
        description="Pick the closest match. Automated screening will confirm the category from your photo."
      >
        <fieldset>
          <legend className="sr-only">Damage type</legend>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {CATEGORIES.map((value) => {
              const active = category === value
              return (
                <label
                  key={value}
                  className={cn(
                    'relative flex cursor-pointer flex-col gap-2 rounded-xl border px-3 py-3 transition-colors',
                    active
                      ? 'border-brand bg-brand/5 ring-2 ring-brand/20'
                      : 'border-border bg-card hover:border-brand/50 hover:bg-brand/[0.03]',
                  )}
                >
                  <input
                    type="radio"
                    name="category"
                    value={value}
                    checked={active}
                    onChange={() => setCategory(value)}
                    className="sr-only"
                  />
                  <CategoryIcon
                    category={value}
                    className={cn('size-5', active ? 'text-brand' : 'text-muted-foreground')}
                  />
                  <span className="text-xs font-semibold leading-snug text-foreground">
                    {CATEGORY_LABELS[value]}
                  </span>
                </label>
              )
            })}
          </div>
          {category && (
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{CATEGORY_HINTS[category]}</p>
          )}
          {fieldErrors.category && (
            <p className="mt-2 text-xs font-medium text-critical" role="alert">
              {fieldErrors.category}
            </p>
          )}
        </fieldset>

        <fieldset className="mt-6">
          <legend className="mb-2 text-sm font-medium text-foreground">How serious is it?</legend>
          <div className="grid gap-2 sm:grid-cols-4">
            {SEVERITIES.map((value) => {
              const active = severity === value
              return (
                <label
                  key={value}
                  className={cn(
                    'flex cursor-pointer flex-col gap-1 rounded-lg border px-3 py-2.5 transition-colors',
                    active
                      ? 'border-ink bg-ink text-white'
                      : 'border-border bg-card text-foreground hover:border-ink/40',
                  )}
                >
                  <input
                    type="radio"
                    name="severity"
                    value={value}
                    checked={active}
                    onChange={() => setSeverity(value)}
                    className="sr-only"
                  />
                  <span className="text-sm font-semibold">{SEVERITY_LABELS[value]}</span>
                  <span className={cn('text-[11px] leading-snug', active ? 'text-white/70' : 'text-muted-foreground')}>
                    {SEVERITY_HINTS[value]}
                  </span>
                </label>
              )
            })}
          </div>
        </fieldset>

        <div className="mt-6">
          <Field
            label="Describe the damage"
            htmlFor="description"
            hint={`${description.length}/2000 characters`}
            error={fieldErrors.description}
            required
          >
            <Textarea
              id="description"
              name="description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              maxLength={2000}
              rows={4}
              placeholder="e.g. Deep pothole across the left lane just after the Shivaji Road junction. Two-wheelers swerve into the oncoming lane to avoid it, especially at night."
              aria-invalid={Boolean(fieldErrors.description)}
            />
          </Field>
        </div>
      </Section>

      {/* Location */}
      <Section
        step="03"
        title="Where is it?"
        description="Use your current location while standing at the spot. Coordinates decide which authority owns the road."
      >
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            onClick={captureLocation}
            disabled={locating}
            variant="outline"
            className="h-10 rounded-lg px-4"
          >
            {locating ? (
              <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Crosshair className="size-4" aria-hidden="true" />
            )}
            {locating ? 'Finding your location…' : 'Use my current location'}
          </Button>
          {latitude && longitude && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-teal/10 px-3 py-1.5 text-xs font-medium text-teal">
              <MapPin className="size-3.5" aria-hidden="true" />
              {Number(latitude).toFixed(5)}, {Number(longitude).toFixed(5)}
              {accuracy !== null ? ` · ±${accuracy} m` : ''}
            </span>
          )}
        </div>

        {locationMessage && (
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground" role="status">
            {locationMessage}
          </p>
        )}

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Latitude" htmlFor="latitude" required error={fieldErrors.latitude}>
            <Input
              id="latitude"
              name="latitude"
              inputMode="decimal"
              value={latitude}
              onChange={(event) => setLatitude(event.target.value)}
              placeholder="26.449900"
              className="h-11 tabular"
            />
          </Field>
          <Field label="Longitude" htmlFor="longitude" required error={fieldErrors.longitude}>
            <Input
              id="longitude"
              name="longitude"
              inputMode="decimal"
              value={longitude}
              onChange={(event) => setLongitude(event.target.value)}
              placeholder="80.331900"
              className="h-11 tabular"
            />
          </Field>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field
            label="Nearest address or crossing"
            htmlFor="address"
            hint="Helps the crew find the spot quickly."
            error={fieldErrors.address}
          >
            <Input
              id="address"
              name="address"
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              placeholder="Shivaji Road, near Phool Bagh"
              className="h-11"
            />
          </Field>
          <Field label="Landmark" htmlFor="landmark" error={fieldErrors.landmark}>
            <Input
              id="landmark"
              name="landmark"
              value={landmark}
              onChange={(event) => setLandmark(event.target.value)}
              placeholder="Opposite Kanpur Central bus stand"
              className="h-11"
            />
          </Field>
        </div>

        {segments.length > 0 && (
          <div className="mt-4">
            <Field
              label="Road or stretch"
              htmlFor="roadSegmentId"
              hint="Choosing the road lets us route the complaint to its recorded owner."
              error={fieldErrors.roadSegmentId}
            >
              <select
                id="roadSegmentId"
                name="roadSegmentId"
                value={segmentId}
                onChange={(event) => setSegmentId(event.target.value)}
                className="h-11 w-full rounded-lg border border-input bg-transparent px-3 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <option value="">Not sure which road</option>
                {segments.map((segment) => (
                  <option key={segment.id} value={segment.id}>
                    {segment.name}
                    {segment.road_code ? ` (${segment.road_code})` : ''}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        )}

        <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-muted/40 px-4 py-3">
          <input
            type="checkbox"
            checked={isPublic}
            onChange={(event) => setIsPublic(event.target.checked)}
            className="mt-0.5 size-4 accent-[color:var(--brand)]"
          />
          <span>
            <span className="block text-sm font-medium text-foreground">Show on the public complaint map</span>
            <span className="block text-xs leading-relaxed text-muted-foreground">
              Only the category, severity, status and rough location are published. Your name and photos stay private.
            </span>
          </span>
        </label>
      </Section>

      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-teal" aria-hidden="true" />
          Submitting a knowingly false complaint is a misuse of the civic system. Photos are checked for duplicates and authenticity.
        </p>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:items-end">
          {busy && (
            <div
              role="status"
              aria-live="polite"
              className="flex w-full items-center gap-2 text-xs text-muted-foreground sm:w-64"
            >
              <LoaderCircle className="size-3.5 shrink-0 animate-spin" aria-hidden="true" />
              <span>Uploading photos and running automated screening…</span>
            </div>
          )}
          <Button
            type="submit"
            size="lg"
            disabled={busy}
            className="h-11 w-full rounded-xl text-sm font-semibold sm:w-auto sm:min-w-48"
          >
            {busy && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
            {busy ? 'Submitting…' : 'Submit complaint'}
          </Button>
        </div>
      </div>
    </form>
  )
}

function Section({
  step,
  title,
  description,
  children,
}: {
  step: string
  title: string
  description: string
  children: React.ReactNode
}) {
  return (
    <section className="rounded-xl border border-border bg-card shadow-[0_1px_2px_rgba(16,27,45,0.04)]">
      <div className="flex gap-4 border-b border-border px-5 py-4">
        <span className="tabular font-heading text-sm font-semibold text-brand">{step}</span>
        <div>
          <h2 className="text-sm font-semibold text-foreground">{title}</h2>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{description}</p>
        </div>
      </div>
      <div className="px-5 py-5">{children}</div>
    </section>
  )
}
