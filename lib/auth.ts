import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { isAdminRole, isStaffRole, type Role } from '@/lib/domain'
import type { UserProfile } from '@/lib/types'

export type SessionUser = {
  id: string
  email: string | null
  profile: UserProfile
}

const FALLBACK_PROFILE = (id: string): UserProfile => ({
  id,
  full_name: null,
  phone: null,
  city: 'Kanpur',
  role: 'citizen',
  avatar_url: null,
  is_active: true,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
})

export async function getSession(): Promise<SessionUser | null> {
  if (!isSupabaseConfigured()) return null

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return null

  const { data: profile } = await supabase
    .from('user_profiles')
    .select('id, full_name, phone, city, role, avatar_url, is_active, created_at, updated_at')
    .eq('id', user.id)
    .maybeSingle()

  return {
    id: user.id,
    email: user.email ?? null,
    // A missing profile row means the signup trigger did not run; never elevate.
    profile: (profile as UserProfile | null) ?? FALLBACK_PROFILE(user.id),
  }
}

export async function requireUser(nextPath?: string): Promise<SessionUser> {
  const session = await getSession()
  if (!session) {
    redirect(nextPath ? `/login?next=${encodeURIComponent(nextPath)}` : '/login')
  }
  if (!session.profile.is_active) {
    redirect('/login?error=account_disabled')
  }
  return session
}

export async function requireStaff(nextPath?: string): Promise<SessionUser> {
  const session = await requireUser(nextPath)
  if (!isStaffRole(session.profile.role)) {
    redirect('/dashboard?error=forbidden')
  }
  return session
}

export async function requireAdmin(nextPath?: string): Promise<SessionUser> {
  const session = await requireUser(nextPath)
  if (!isAdminRole(session.profile.role)) {
    redirect('/dashboard?error=forbidden')
  }
  return session
}

export async function requireContractor(nextPath?: string): Promise<SessionUser> {
  const session = await requireUser(nextPath)
  if (session.profile.role !== 'contractor') {
    redirect('/dashboard?error=forbidden')
  }
  return session
}

export async function getContractorProfile(session: SessionUser) {
  if (session.profile.role !== 'contractor') return null
  const { createAdminClient } = await import('@/lib/supabase/admin')
  const admin = createAdminClient()
  const { data: byUser } = await admin
    .from('contractors')
    .select('id, user_id, company_name, authority_id, contact_person, phone, email, is_active')
    .eq('user_id', session.id)
    .maybeSingle()
  if (byUser) return byUser
  if (!session.email) return null
  const { data: byEmail } = await admin
    .from('contractors')
    .select('id, user_id, company_name, authority_id, contact_person, phone, email, is_active')
    .ilike('email', session.email)
    .maybeSingle()
  if (byEmail && !byEmail.user_id) return byEmail
  return null
}

export function hasRole(role: Role | null | undefined, allowed: Role[]) {
  return Boolean(role && allowed.includes(role))
}
