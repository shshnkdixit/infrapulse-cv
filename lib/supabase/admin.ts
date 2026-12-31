import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { getSupabaseUrl } from '@/lib/supabase/config'

/**
 * Service-role client. Bypasses RLS, so every caller must authorize the
 * requesting user itself before touching data. Server-only.
 */
export function createAdminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!key) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY is not configured')
  }

  return createSupabaseClient(getSupabaseUrl()!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

export function isAdminClientConfigured() {
  return Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY)
}
