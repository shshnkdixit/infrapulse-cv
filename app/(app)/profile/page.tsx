import type { Metadata } from 'next'
import { Mail, MapPin, ShieldCheck, UserRound } from 'lucide-react'
import { PageHeader, SectionCard } from '@/components/layout-kit'
import { ProfileForm } from '@/components/profile/profile-form'
import { requireUser } from '@/lib/auth'
import { ROLE_LABELS, formatDate } from '@/lib/domain'

export const metadata: Metadata = {
  title: 'Profile',
  description: 'Manage the contact details on your InfraPulse account.',
}

export default async function ProfilePage() {
  const session = await requireUser('/profile')
  const { profile } = session

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Account"
        title="Profile"
        description="Your name and phone number help authorities reach you only when a repair needs clarification."
      />

      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <SectionCard title="Contact details" description="Used on your complaints and notifications.">
          <ProfileForm fullName={profile.full_name ?? ''} phone={profile.phone ?? ''} />
        </SectionCard>

        <SectionCard title="Account" description="Managed by InfraPulse Kanpur.">
          <dl className="space-y-4">
            <div className="flex items-start gap-3">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                <Mail className="size-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <dt className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                  Email
                </dt>
                <dd className="truncate text-sm text-foreground">{session.email ?? 'Not set'}</dd>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                <ShieldCheck className="size-4" aria-hidden="true" />
              </span>
              <div>
                <dt className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                  Role
                </dt>
                <dd className="text-sm text-foreground">{ROLE_LABELS[profile.role]}</dd>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                <MapPin className="size-4" aria-hidden="true" />
              </span>
              <div>
                <dt className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                  City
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
                  Member since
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
