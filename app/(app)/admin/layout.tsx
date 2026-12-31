import { AdminNav, type AdminTab } from '@/components/admin/admin-nav'
import { requireStaff } from '@/lib/auth'
import { isAdminRole } from '@/lib/domain'

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await requireStaff('/admin')

  const tabs: AdminTab[] = [
    { href: '/admin', label: 'Overview' },
    { href: '/admin/complaints', label: 'Complaint queue' },
    { href: '/admin/authorities', label: 'Authorities' },
  ]

  if (isAdminRole(session.profile.role)) {
    tabs.push({ href: '/admin/users', label: 'Users & roles' }, { href: '/admin/audit', label: 'Audit log' })
  }

  return (
    <div className="space-y-6">
      <AdminNav tabs={tabs} />
      {children}
    </div>
  )
}
