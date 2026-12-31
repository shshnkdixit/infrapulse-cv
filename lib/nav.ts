import {
  BarChart3,
  Bell,
  Building2,
  Camera,
  ClipboardList,
  HardHat,
  LayoutDashboard,
  MapPinned,
  RadioTower,
  ScrollText,
  ShieldAlert,
  ShieldCheck,
  User,
  Users,
  Wrench,
  type LucideIcon,
} from 'lucide-react'
import type { Role } from '@/lib/domain'
import { dictionary, type Locale, type NavKey } from '@/lib/i18n'

export type NavItem = {
  href: string
  label: string
  icon: LucideIcon
  badge?: number
}

export function navForRole(role: Role, unreadCount = 0, locale: Locale = 'en') {
  const nav = dictionary(locale).nav
  const item = (href: string, key: NavKey, icon: LucideIcon, badge?: number): NavItem => ({
    href,
    label: nav[key],
    icon,
    ...(badge ? { badge } : {}),
  })

  const primary: NavItem[] = [
    item('/dashboard', 'overview', LayoutDashboard),
    item('/report', 'reportDamage', Camera),
    item('/complaints', 'myComplaints', ClipboardList),
    item('/notifications', 'notifications', Bell, unreadCount),
    item('/profile', 'profile', User),
  ]

  if (role === 'contractor') {
    primary.splice(1, 0, item('/contractor', 'repairTasks', HardHat))
  }

  const admin: NavItem[] = []

  if (role === 'admin' || role === 'super_admin' || role === 'department_officer') {
    admin.push(
      item('/admin', 'adminOverview', ShieldCheck),
      item('/admin/complaints', 'complaintQueue', ClipboardList),
      item('/admin/authenticity', 'authenticityQueue', ShieldAlert),
      item('/admin/ownership', 'ownershipQueue', MapPinned),
      item('/admin/repairs', 'repairs', Wrench),
      item('/admin/sensors', 'sensorsAi', RadioTower),
      item('/admin/analytics', 'analytics', BarChart3),
      item('/admin/authorities', 'authorities', Building2),
    )
    if (role === 'admin' || role === 'super_admin') {
      admin.push(
        item('/admin/users', 'usersRoles', Users),
        item('/admin/audit', 'auditLog', ScrollText),
      )
    }
  }

  return { primary, admin }
}
