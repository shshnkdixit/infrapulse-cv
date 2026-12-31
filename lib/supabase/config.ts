export function getSupabaseUrl() {
  return process.env.NEXT_PUBLIC_SUPABASE_URL
}

/**
 * Supabase's current "publishable" key (`sb_publishable_…`) replaces the legacy
 * anon key. Both are public client keys; the legacy name is still accepted so
 * deployments that have not renamed the variable keep working.
 */
export function getSupabasePublishableKey() {
  return process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
}

export function isSupabaseConfigured() {
  return Boolean(getSupabaseUrl() && getSupabasePublishableKey())
}
