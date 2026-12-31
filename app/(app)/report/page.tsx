import type { Metadata } from 'next'
import Link from 'next/link'
import { ChevronLeft } from 'lucide-react'
import { requireUser } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { ReportForm } from '@/components/report/report-form'

export const metadata: Metadata = {
  title: 'Report road damage',
  description: 'Submit a pothole, crack or road hazard complaint with a geo-tagged photo.',
}

export default async function ReportPage() {
  await requireUser('/report')
  const supabase = await createClient()

  const { data: segments } = await supabase
    .from('road_segments')
    .select('id, name, road_code')
    .eq('is_active', true)
    .order('name', { ascending: true })
    .limit(500)

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
          Back to overview
        </Link>
        <h1 className="mt-3 font-heading text-2xl font-semibold text-ink sm:text-3xl">
          Report road damage
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Add a clear photo, confirm where it is and tell us what you see. Automated screening checks
          the photo before a reviewer at the road-owning authority picks it up.
        </p>
      </div>

      <ReportForm segments={(segments ?? []) as { id: string; name: string; road_code: string | null }[]} />
    </div>
  )
}
