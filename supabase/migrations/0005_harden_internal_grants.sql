-- Non-destructive hardening: the migration bookkeeping table was created
-- outside the RLS loop in 0001 and inherited Supabase's default grants for
-- anon/authenticated. Lock it down, and reduce the public map view to SELECT.

alter table if exists public.schema_migrations enable row level security;
revoke all on table public.schema_migrations from anon, authenticated;

revoke insert, update, delete, truncate, references, trigger
  on table public.public_report_map from anon, authenticated;
grant select on table public.public_report_map to anon, authenticated;
