import type { Metadata } from 'next'
import { Building2, Globe, Mail, Phone } from 'lucide-react'
import { PageHeader, SectionCard } from '@/components/layout-kit'
import { AuthorityToggle } from '@/components/admin/authority-toggle'
import { requireStaff } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { isAdminRole } from '@/lib/domain'
import { cn } from '@/lib/utils'

export const metadata: Metadata = {
  title: 'Road authorities',
  description: 'The agencies accountable for road ownership across Kanpur.',
}

type AuthorityRow = {
  id: string
  name: string
  code: string
  authority_type: string
  contact_email: string | null
  contact_phone: string | null
  website: string | null
  notes: string | null
  is_active: boolean
  departments: { id: string; name: string; is_active: boolean }[]
}

const TYPE_LABELS: Record<string, string> = {
  municipal: 'Municipal corporation',
  pwd: 'Public works',
  development_authority: 'Development authority',
  jal_nigam: 'Water & sewerage',
  electricity: 'Electricity board',
  other: 'Other',
}

export default async function AdminAuthoritiesPage() {
  const session = await requireStaff('/admin/authorities')
  const canManage = isAdminRole(session.profile.role)
  const admin = createAdminClient()

  const { data } = await admin
    .from('authorities')
    .select(
      'id, name, code, authority_type, contact_email, contact_phone, website, notes, is_active, departments(id, name, is_active)',
    )
    .order('name')

  const authorities = (data ?? []) as unknown as AuthorityRow[]

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Directory"
        title="Road authorities"
        description="Who owns which roads, their departments, and the contact route for escalations. Only administrators can activate or retire an authority."
      />

      <div className="grid gap-4 md:grid-cols-2">
        {authorities.map((authority) => (
          <SectionCard
            key={authority.id}
            className={cn(!authority.is_active && 'opacity-70')}
            title={authority.name}
            description={`${TYPE_LABELS[authority.authority_type] ?? authority.authority_type.replace(/_/g, ' ')} · ${authority.code}`}
            actions={
              canManage ? (
                <AuthorityToggle
                  authorityId={authority.id}
                  authorityName={authority.name}
                  isActive={authority.is_active}
                />
              ) : (
                <span
                  className={cn(
                    'rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset',
                    authority.is_active
                      ? 'bg-success/10 text-success ring-success/25'
                      : 'bg-muted text-muted-foreground ring-border',
                  )}
                >
                  {authority.is_active ? 'Active' : 'Inactive'}
                </span>
              )
            }
          >
            <div className="space-y-3 text-sm">
              <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-muted-foreground">
                {authority.contact_email && (
                  <a
                    href={`mailto:${authority.contact_email}`}
                    className="inline-flex items-center gap-1.5 hover:text-foreground"
                  >
                    <Mail className="size-3.5" aria-hidden="true" />
                    {authority.contact_email}
                  </a>
                )}
                {authority.contact_phone && (
                  <a
                    href={`tel:${authority.contact_phone}`}
                    className="inline-flex items-center gap-1.5 hover:text-foreground"
                  >
                    <Phone className="size-3.5" aria-hidden="true" />
                    {authority.contact_phone}
                  </a>
                )}
                {authority.website && (
                  <a
                    href={authority.website}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex items-center gap-1.5 hover:text-foreground"
                  >
                    <Globe className="size-3.5" aria-hidden="true" />
                    Website
                  </a>
                )}
              </div>

              {authority.notes && (
                <p className="text-xs leading-relaxed text-muted-foreground">{authority.notes}</p>
              )}

              <div>
                <p className="flex items-center gap-1.5 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                  <Building2 className="size-3" aria-hidden="true" />
                  Departments
                </p>
                {authority.departments.filter((dept) => dept.is_active).length === 0 ? (
                  <p className="mt-1 text-xs text-muted-foreground">No departments mapped yet.</p>
                ) : (
                  <ul className="mt-1.5 flex flex-wrap gap-1.5">
                    {authority.departments
                      .filter((dept) => dept.is_active)
                      .map((dept) => (
                        <li
                          key={dept.id}
                          className="rounded-full border border-border bg-muted/50 px-2.5 py-0.5 text-xs text-foreground"
                        >
                          {dept.name}
                        </li>
                      ))}
                  </ul>
                )}
              </div>
            </div>
          </SectionCard>
        ))}
      </div>
    </div>
  )
}
