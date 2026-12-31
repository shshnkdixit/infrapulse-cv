#!/usr/bin/env node
// Applies supabase/migrations/*.sql in filename order, once each.
// Usage: node scripts/db-migrate.mjs   (needs POSTGRES_URL_NON_POOLING or POSTGRES_URL)
import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import pg from 'pg'

const connectionString = process.env.POSTGRES_URL_NON_POOLING || process.env.POSTGRES_URL
if (!connectionString) {
  console.error('POSTGRES_URL_NON_POOLING or POSTGRES_URL is required')
  process.exit(1)
}

const migrationsDir = path.join(process.cwd(), 'supabase', 'migrations')
// Supabase's pooler presents a chain that Node does not ship; the URL's sslmode
// takes precedence over the ssl option, so drop it and set the TLS options directly.
const url = new URL(connectionString)
url.searchParams.delete('sslmode')
const client = new pg.Client({ connectionString: url.toString(), ssl: { rejectUnauthorized: false } })

await client.connect()
await client.query(`
  create table if not exists public.schema_migrations (
    name text primary key,
    applied_at timestamptz not null default now()
  )
`)

const files = (await readdir(migrationsDir)).filter((name) => name.endsWith('.sql')).sort()
let applied = 0

for (const file of files) {
  const { rowCount } = await client.query('select 1 from public.schema_migrations where name = $1', [file])
  if (rowCount > 0) {
    console.log(`skip  ${file} (already applied)`)
    continue
  }
  const sql = await readFile(path.join(migrationsDir, file), 'utf8')
  try {
    await client.query('begin')
    await client.query(sql)
    await client.query('insert into public.schema_migrations (name) values ($1)', [file])
    await client.query('commit')
    console.log(`apply ${file}`)
    applied += 1
  } catch (error) {
    await client.query('rollback')
    console.error(`fail  ${file}: ${error.message}`)
    await client.end()
    process.exit(1)
  }
}

await client.end()
console.log(`done (${applied} applied, ${files.length - applied} skipped)`)
