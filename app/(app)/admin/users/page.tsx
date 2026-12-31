import type { Metadata } from 'next'
import { PageHeader } from '@/components/layout-kit'
import { UserControls } from '@/components/admin/user-controls'
import { requireAdmin } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { ROLE_LABELS, formatDate, type Role } from '@/lib/domain'
import { cn } from '@/lib/utils'

export const metadata: Metadata = {
  title: 'Users & roles',
  description: 'Manage who can review, assign and administer road damage complaints.',
}

type ProfileRow = {
  id: string
  full_name: string | null
  phone: string | null
  city: string
  role: Role
  is_active: boolean
  created_at: string
}

export default async function AdminUsersPage() {
  const session = await requireAdmin('/admin/users')
  const admin = createAdminClient()

  const [{ data: profileRows }, authResult] = await Promise.all([
    admin
      .from('user_profiles')
      .select('id, full_name, phone, city, role, is_active, created_at')
      .order('created_at', { ascending: false })
      .limit(200),
    admin.auth.admin.listUsers({ page: 1, perPage: 200 }),
  ])

  const profiles = (profileRows ?? []) as ProfileRow[]
  const emailById = new Map<string, string>()
  for (const user of authResult.data?.users ?? []) {
    if (user.email) emailById.set(user.id, user.email)
  }

  const canElevate = session.profile.role === 'super_admin'

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Access control"
        title="Users & roles"
        description="Citizens report damage; department officers and admins review and assign; super admins manage access. Role changes are recorded in the audit log."
      />

      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-[0_1px_2px_rgba(16,27,45,0.04)]">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead>
              <tr className="border-b border-border text-[11px] tracking-wide text-muted-foreground uppercase">
                <th scope="col" className="px-4 py-3 font-medium">
                  Person
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  City
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Joined
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Role & access
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {profiles.map((profile) => {
                const email = emailById.get(profile.id)
                const isSelf = profile.id === session.id
                return (
                  <tr key={profile.id} className={cn(!profile.is_active && 'bg-muted/30')}>
                    <td className="px-4 py-3">
                      <p className="font-medium text-foreground">
                        {profile.full_name || 'Unnamed account'}
                        {isSelf && (
                          <span className="ml-2 rounded-full bg-brand/10 px-2 py-0.5 text-[11px] font-semibold text-brand">
                            You
                          </span>
                        )}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">{email ?? 'Email unavailable'}</p>
                      {profile.phone && (
                        <p className="text-xs text-muted-foreground">{profile.phone}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{profile.city}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {formatDate(profile.created_at)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-col gap-1.5">
                        <UserControls
                          userId={profile.id}
                          role={profile.role}
                          isActive={profile.is_active}
                          isSelf={isSelf}
                          canElevate={canElevate}
                        />
                        {!profile.is_active && (
                          <span className="text-[11px] font-medium text-critical">
                            Disabled — cannot sign in
                          </span>
                        )}
                        {isSelf && (
                          <span className="sr-only">{ROLE_LABELS[profile.role]}</span>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
