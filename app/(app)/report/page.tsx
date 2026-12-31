import type { Metadata } from 'next'
import Link from 'next/link'
import { ChevronLeft } from 'lucide-react'
import { requireUser } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { ReportForm } from '@/components/report/report-form'
import { getDictionary } from '@/lib/i18n-server'

export const metadata: Metadata = {
  title: 'Report road damage',
  description: 'Submit a pothole, crack or road hazard complaint with a geo-tagged photo.',
  robots: { index: false, follow: false },
}

export default async function ReportPage() {
  await requireUser('/report')
  const supabase = await createClient()
  const { locale, dict } = await getDictionary()
  const copy = dict.app.reportPage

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
          {copy.back}
        </Link>
        <h1 className="mt-3 font-heading text-2xl font-semibold text-ink sm:text-3xl">{copy.title}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">{copy.lead}</p>
      </div>

      <ReportForm
        segments={(segments ?? []) as { id: string; name: string; road_code: string | null }[]}
        locale={locale}
        t={dict.app.reportForm}
      />
    </div>
  )
}
