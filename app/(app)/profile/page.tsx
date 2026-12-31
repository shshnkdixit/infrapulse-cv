import type { Metadata } from 'next'
import { Mail, MapPin, ShieldCheck, UserRound } from 'lucide-react'
import { PageHeader, SectionCard } from '@/components/layout-kit'
import { ProfileForm } from '@/components/profile/profile-form'
import { requireUser } from '@/lib/auth'
import { getDictionary } from '@/lib/i18n-server'
import { formatDate } from '@/lib/domain'

export const metadata: Metadata = {
  title: 'Profile',
  description: 'Manage the contact details on your InfraPulse account.',
  robots: { index: false, follow: false },
}

export default async function ProfilePage() {
  const session = await requireUser('/profile')
  const { dict } = await getDictionary()
  const copy = dict.app.profilePage
  const { profile } = session

  return (
    <div className="space-y-6">
      <PageHeader eyebrow={copy.eyebrow} title={copy.title} description={copy.description} />

      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <SectionCard title={copy.contactTitle} description={copy.contactDesc}>
          <ProfileForm
            fullName={profile.full_name ?? ''}
            phone={profile.phone ?? ''}
            t={dict.app.profileForm}
          />
        </SectionCard>

        <SectionCard title={copy.accountTitle} description={copy.accountDesc}>
          <dl className="space-y-4">
            <div className="flex items-start gap-3">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                <Mail className="size-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <dt className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                  {copy.email}
                </dt>
                <dd className="truncate text-sm text-foreground">{session.email ?? copy.notSet}</dd>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                <ShieldCheck className="size-4" aria-hidden="true" />
              </span>
              <div>
                <dt className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                  {copy.role}
                </dt>
                <dd className="text-sm text-foreground">{dict.roles[profile.role]}</dd>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                <MapPin className="size-4" aria-hidden="true" />
              </span>
              <div>
                <dt className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                  {copy.city}
                </dt>
                <dd className="text-sm text-foreground">{profile.city}</dd>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                <UserRound className="size-4" aria-hidden="true" />
              </span>
              <div>
                <dt className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                  {copy.memberSince}
                </dt>
                <dd className="text-sm text-foreground">{formatDate(profile.created_at)}</dd>
              </div>
            </div>
          </dl>
        </SectionCard>
      </div>
    </div>
  )
}
