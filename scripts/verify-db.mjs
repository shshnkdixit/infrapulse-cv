#!/usr/bin/env node
// Read-only verification of the InfraPulse Supabase schema, RLS and grants.
// Usage: POSTGRES_URL_NON_POOLING=... node scripts/verify-db.mjs
// Performs SELECTs only — it never writes, migrates or deletes anything.
import pg from 'pg'

const connectionString = process.env.POSTGRES_URL_NON_POOLING || process.env.POSTGRES_URL
if (!connectionString) {
  console.error('POSTGRES_URL_NON_POOLING or POSTGRES_URL is required')
  process.exit(1)
}

const url = new URL(connectionString)
// Supabase's pooler presents a certificate chain Node does not ship; the URL's
// sslmode takes precedence over the ssl option, so drop it and set TLS directly.
url.searchParams.delete('sslmode')
const client = new pg.Client({ connectionString: url.toString(), ssl: { rejectUnauthorized: false } })

const EXPECTED_TABLES = [
  'audit_logs',
  'authorities',
  'authority_submission_packages',
  'complaint_assignments',
  'complaint_updates',
  'contractors',
  'damage_evidence',
  'departments',
  'duplicate_report_groups',
  'escalations',
  'image_verification_results',
  'maintenance_zones',
  'notification_deliveries',
  'notifications',
  'officers',
  'ownership_verification_queue',
  'public_analytics',
  'repair_comparisons',
  'repair_evidence',
  'repair_tasks',
  'road_reports',
  'road_segments',
  'schema_migrations',
  'sensor_devices',
  'sensor_events',
  'sensor_sessions',
  'sla_policies',
  'user_profiles',
]

const EXPECTED_FUNCTIONS = [
  'get_public_dashboard',
  'get_public_stats',
  'handle_new_user',
  'log_audit_event',
  'nearby_public_hazards',
  'refresh_public_analytics',
  'run_sla_escalation',
  'set_updated_at',
]

const PUBLIC_FUNCTIONS = ['get_public_dashboard', 'get_public_stats', 'nearby_public_hazards']
const SERVER_ONLY_FUNCTIONS = ['refresh_public_analytics', 'run_sla_escalation', 'handle_new_user', 'guard_profile_privileges']

const results = []
function record(level, label, detail) {
  results.push({ level, label, detail })
  console.log(`${level.padEnd(4)}  ${label}${detail ? ` — ${detail}` : ''}`)
}
const pass = (label, detail) => record('PASS', label, detail)
const warn = (label, detail) => record('WARN', label, detail)
const fail = (label, detail) => record('FAIL', label, detail)

function describeTarget() {
  // Pooler usernames look like "postgres.<project-ref>"; print the ref, never credentials.
  const refFromUser = decodeURIComponent(url.username).split('.')[1]
  console.log(`Target host: ${url.hostname}`)
  if (refFromUser) console.log(`Project ref (from connection user): ${refFromUser}`)
  console.log('Mode: read-only preflight\n')
}

try {
  await client.connect()
  describeTarget()

  // 1. Tables
  const { rows: tableRows } = await client.query(
    `select table_name from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' order by 1`,
  )
  const tables = tableRows.map((row) => row.table_name)
  const missingTables = EXPECTED_TABLES.filter((name) => !tables.includes(name))
  if (missingTables.length === 0) pass('All expected tables exist', `${tables.length} tables`)
  else fail('Missing tables', missingTables.join(', '))

  const extraTables = tables.filter((name) => !EXPECTED_TABLES.includes(name))
  if (extraTables.length > 0) warn('Unexpected tables in public schema', extraTables.join(', '))

  // 2. Migration bookkeeping
  let migrationNames = []
  try {
    const { rows } = await client.query('select name from public.schema_migrations order by 1')
    migrationNames = rows.map((row) => row.name)
  } catch (error) {
    fail('schema_migrations is not readable', error.message)
  }
  if (migrationNames.length > 0) {
    pass('Applied migrations', migrationNames.join(', '))
    if (!migrationNames.some((name) => name.startsWith('0005'))) {
      fail('Migration 0005 not recorded', 'apply supabase/migrations/0005_harden_internal_grants.sql')
    } else {
      pass('Migration 0005 recorded')
    }
  } else {
    warn('No migration rows found', 'schema_migrations is empty — migrations may have been applied manually')
  }

  // 3. RLS on every public base table
  const { rows: rlsRows } = await client.query(
    `select c.relname, c.relrowsecurity
       from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r'
      order by 1`,
  )
  const rlsOff = rlsRows.filter((row) => !row.relrowsecurity).map((row) => row.relname)
  if (rlsOff.length === 0) pass('Row Level Security enabled on every public table')
  else fail('RLS disabled', rlsOff.join(', '))

  // 4. schema_migrations must not be reachable with anon/authenticated
  const { rows: grantRows } = await client.query(
    `select table_name, grantee, string_agg(privilege_type, ',' order by privilege_type) privs
       from information_schema.role_table_grants
      where table_schema = 'public' and grantee in ('anon', 'authenticated')
      group by 1, 2 order by 1, 2`,
  )
  const migrationsGrants = grantRows.filter((row) => row.table_name === 'schema_migrations')
  if (migrationsGrants.length === 0) pass('schema_migrations has no anon/authenticated grants')
  else fail('schema_migrations is accessible to API roles', JSON.stringify(migrationsGrants))

  const viewGrants = grantRows.filter((row) => row.table_name === 'public_report_map')
  const viewGrantsOk =
    viewGrants.length > 0 && viewGrants.every((row) => row.privs.split(',').join(',') === 'SELECT')
  if (viewGrantsOk) pass('public_report_map granted SELECT only', viewGrants.map((row) => row.grantee).join(', '))
  else fail('public_report_map privileges', JSON.stringify(viewGrants))

  // 5. Expected views
  const { rows: viewRows } = await client.query(
    `select table_name from information_schema.views where table_schema = 'public' order by 1`,
  )
  const views = viewRows.map((row) => row.table_name)
  if (views.includes('public_report_map')) pass('View public_report_map exists')
  else fail('Missing view', 'public_report_map')

  // 6. Functions and execute grants
  const { rows: fnRows } = await client.query(
    `select p.proname,
            has_function_privilege('anon', p.oid, 'execute') as anon_exec,
            has_function_privilege('authenticated', p.oid, 'execute') as auth_exec
       from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname = any($1::text[])
      order by 1`,
    [EXPECTED_FUNCTIONS],
  )
  const fnNames = fnRows.map((row) => row.proname)
  const missingFns = EXPECTED_FUNCTIONS.filter((name) => !fnNames.includes(name))
  if (missingFns.length === 0) pass('All expected functions exist')
  else fail('Missing functions', missingFns.join(', '))

  for (const name of PUBLIC_FUNCTIONS) {
    const fn = fnRows.find((row) => row.proname === name)
    if (!fn) continue
    if (fn.anon_exec && fn.auth_exec) pass(`${name} executable by anon/authenticated`)
    else fail(`${name} not executable by anon/authenticated`)
  }
  for (const name of SERVER_ONLY_FUNCTIONS) {
    const fn = fnRows.find((row) => row.proname === name)
    if (!fn) continue
    if (!fn.anon_exec && !fn.auth_exec) pass(`${name} restricted to service role`)
    else fail(`${name} executable by anon/authenticated`)
  }

  // 7. Storage bucket
  try {
    const { rows: bucketRows } = await client.query(
      `select id, public, file_size_limit from storage.buckets where id = 'report-evidence'`,
    )
    if (bucketRows.length === 0) fail('Storage bucket report-evidence missing')
    else if (bucketRows[0].public) fail('Storage bucket report-evidence is public', 'expected private')
    else pass('Storage bucket report-evidence is private', `limit ${bucketRows[0].file_size_limit} bytes`)
  } catch (error) {
    warn('Could not read storage.buckets', error.message)
  }

  // 8. Existing data (informational only)
  console.log('\nExisting row counts (read-only):')
  for (const table of ['authorities', 'departments', 'road_segments', 'sla_policies', 'user_profiles', 'road_reports', 'damage_evidence', 'repair_tasks', 'sensor_events', 'audit_logs']) {
    if (!tables.includes(table)) continue
    const { rows } = await client.query(`select count(*)::int as n from public.${table}`)
    console.log(`  ${table.padEnd(20)} ${rows[0].n}`)
  }

  const failures = results.filter((item) => item.level === 'FAIL')
  const warnings = results.filter((item) => item.level === 'WARN')
  console.log(`\nSummary: ${results.length - failures.length - warnings.length} pass, ${warnings.length} warn, ${failures.length} fail`)
  await client.end()
  process.exit(failures.length > 0 ? 1 : 0)
} catch (error) {
  console.error('Verification failed to run:', error.message)
  await client.end().catch(() => {})
  process.exit(1)
}
