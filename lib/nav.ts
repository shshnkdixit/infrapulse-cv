import {
  Bell,
  Building2,
  Camera,
  ClipboardList,
  LayoutDashboard,
  ScrollText,
  ShieldCheck,
  User,
  Users,
  type LucideIcon,
} from 'lucide-react'
import type { Role } from '@/lib/domain'

export type NavItem = {
  href: string
  label: string
  icon: LucideIcon
  badge?: number
}

export function navForRole(role: Role, unreadCount = 0) {
  const primary: NavItem[] = [
    { href: '/dashboard', label: 'Overview', icon: LayoutDashboard },
    { href: '/report', label: 'Report damage', icon: Camera },
    { href: '/complaints', label: 'My complaints', icon: ClipboardList },
    { href: '/notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
    { href: '/profile', label: 'Profile', icon: User },
  ]

  const admin: NavItem[] = []

  if (role === 'admin' || role === 'super_admin' || role === 'department_officer') {
    admin.push(
      { href: '/admin', label: 'Admin overview', icon: ShieldCheck },
      { href: '/admin/complaints', label: 'Complaint queue', icon: ClipboardList },
      { href: '/admin/authorities', label: 'Authorities', icon: Building2 },
    )
    if (role === 'admin' || role === 'super_admin') {
      admin.push(
        { href: '/admin/users', label: 'Users & roles', icon: Users },
        { href: '/admin/audit', label: 'Audit log', icon: ScrollText },
      )
    }
  }

  return { primary, admin }
}
