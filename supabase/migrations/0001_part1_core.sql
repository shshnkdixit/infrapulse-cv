-- InfraPulse Part 1 core schema (reconstructed from the application code)
-- Idempotent: safe to re-run on an existing project.

create extension if not exists pgcrypto;

-- ------------------------------------------------------------------ profiles
create table if not exists public.user_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  city text not null default 'Kanpur',
  role text not null default 'citizen' check (role in ('citizen','department_officer','contractor','admin','super_admin')),
  avatar_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- --------------------------------------------------------------- authorities
create table if not exists public.authorities (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text not null unique,
  authority_type text not null default 'other' check (authority_type in ('municipal','pwd','nhai','development_authority','other')),
  city text not null default 'Kanpur',
  state text not null default 'Uttar Pradesh',
  contact_email text,
  contact_phone text,
  website text,
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.departments (
  id uuid primary key default gen_random_uuid(),
  authority_id uuid not null references public.authorities(id) on delete cascade,
  name text not null,
  code text,
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (authority_id, name)
);

create table if not exists public.maintenance_zones (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text,
  city text not null default 'Kanpur',
  authority_id uuid references public.authorities(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.road_segments (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  road_code text,
  city text not null default 'Kanpur',
  authority_id uuid references public.authorities(id) on delete set null,
  department_id uuid references public.departments(id) on delete set null,
  maintenance_zone_id uuid references public.maintenance_zones(id) on delete set null,
  ownership_verified boolean not null default false,
  ownership_source text,
  is_active boolean not null default true,
  start_lat double precision,
  start_lng double precision,
  end_lat double precision,
  end_lng double precision,
  corridor_radius_m int not null default 60,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.officers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  authority_id uuid not null references public.authorities(id) on delete cascade,
  department_id uuid references public.departments(id) on delete set null,
  designation text,
  employee_code text,
  phone text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.contractors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  authority_id uuid references public.authorities(id) on delete set null,
  company_name text not null,
  contact_person text,
  phone text,
  email text,
  registration_no text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------- road reports
create sequence if not exists public.complaint_id_seq start 1;

create table if not exists public.road_reports (
  id uuid primary key default gen_random_uuid(),
  complaint_id text not null unique default ('IP-' || lpad(nextval('public.complaint_id_seq')::text, 6, '0')),
  reporter_id uuid references auth.users(id) on delete set null,
  category text not null check (category in ('pothole','road_crack','broken_surface','waterlogging','damaged_manhole','road_subsidence','drainage_damage','other_hazard')),
  description text not null,
  severity text not null check (severity in ('low','medium','high','critical')),
  status text not null default 'submitted' check (status in ('submitted','ai_verification','pending_review','verified','authority_assigned','in_progress','repair_completed','awaiting_confirmation','resolved','rejected','duplicate','on_hold','reopened','escalated')),
  priority text not null default 'normal' check (priority in ('low','normal','high','urgent')),
  latitude double precision not null,
  longitude double precision not null,
  location_accuracy_m double precision,
  address text,
  landmark text,
  city text not null default 'Kanpur',
  maintenance_zone_id uuid references public.maintenance_zones(id) on delete set null,
  road_segment_id uuid references public.road_segments(id) on delete set null,
  authority_id uuid references public.authorities(id) on delete set null,
  department_id uuid references public.departments(id) on delete set null,
  ownership_status text not null default 'unverified' check (ownership_status in ('unverified','verified','ambiguous')),
  is_public boolean not null default true,
  is_suspicious boolean not null default false,
  suspicious_reason text,
  ai_status text not null default 'not_configured' check (ai_status in ('not_configured','pending','completed','failed')),
  ai_detected_category text,
  ai_confidence double precision,
  ai_severity text,
  ai_bounding_boxes jsonb,
  ai_model_version text,
  ai_processed_at timestamptz,
  rejection_reason text,
  reported_at timestamptz not null default now(),
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists road_reports_reporter_idx on public.road_reports (reporter_id, reported_at desc);
create index if not exists road_reports_status_idx on public.road_reports (status);
create index if not exists road_reports_location_idx on public.road_reports (latitude, longitude);
create index if not exists road_reports_authority_idx on public.road_reports (authority_id);
create index if not exists road_reports_reported_idx on public.road_reports (reported_at desc);

create table if not exists public.damage_evidence (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.road_reports(id) on delete cascade,
  uploaded_by uuid references auth.users(id) on delete set null,
  storage_path text not null,
  file_name text,
  mime_type text not null,
  file_size_bytes bigint not null default 0,
  sha256 text,
  captured_at timestamptz,
  source text not null default 'camera' check (source in ('camera','gallery')),
  caption text,
  created_at timestamptz not null default now()
);
create index if not exists damage_evidence_report_idx on public.damage_evidence (report_id);
create index if not exists damage_evidence_sha_idx on public.damage_evidence (sha256);

create table if not exists public.complaint_updates (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.road_reports(id) on delete cascade,
  status text not null,
  title text not null,
  description text,
  is_public boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists complaint_updates_report_idx on public.complaint_updates (report_id, created_at);

create table if not exists public.complaint_assignments (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.road_reports(id) on delete cascade,
  authority_id uuid references public.authorities(id) on delete set null,
  department_id uuid references public.departments(id) on delete set null,
  officer_id uuid references public.officers(id) on delete set null,
  contractor_id uuid references public.contractors(id) on delete set null,
  assigned_by uuid references auth.users(id) on delete set null,
  note text,
  status text not null default 'active' check (status in ('active','reassigned','completed','cancelled')),
  assigned_at timestamptz not null default now(),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists complaint_assignments_report_idx on public.complaint_assignments (report_id, assigned_at desc);

create table if not exists public.image_verification_results (
  id uuid primary key default gen_random_uuid(),
  evidence_id uuid references public.damage_evidence(id) on delete cascade,
  report_id uuid references public.road_reports(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','completed','failed','not_configured')),
  provider text,
  model_version text,
  duplicate_detected boolean not null default false,
  duplicate_of_evidence_id uuid references public.damage_evidence(id) on delete set null,
  exact_duplicate boolean not null default false,
  perceptual_hash text,
  perceptual_distance int,
  metadata_consistent boolean,
  road_scene_detected boolean,
  suspicion_score double precision,
  suspicion_reasons jsonb,
  processed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists image_verification_report_idx on public.image_verification_results (report_id);

create table if not exists public.duplicate_report_groups (
  id uuid primary key default gen_random_uuid(),
  canonical_report_id uuid not null references public.road_reports(id) on delete cascade,
  report_id uuid not null references public.road_reports(id) on delete cascade,
  reason text,
  created_at timestamptz not null default now(),
  unique (canonical_report_id, report_id)
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  report_id uuid references public.road_reports(id) on delete cascade,
  kind text not null default 'general',
  title text not null,
  body text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  actor_role text,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  report_id uuid references public.road_reports(id) on delete set null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists audit_logs_created_idx on public.audit_logs (created_at desc);

create table if not exists public.public_analytics (
  city text primary key,
  total_reports int not null default 0,
  resolved_reports int not null default 0,
  verified_reports int not null default 0,
  in_progress_reports int not null default 0,
  pending_reports int not null default 0,
  critical_open_reports int not null default 0,
  avg_resolution_hours double precision,
  refreshed_at timestamptz not null default now()
);

create table if not exists public.sla_policies (
  id uuid primary key default gen_random_uuid(),
  severity text not null unique check (severity in ('low','medium','high','critical')),
  ack_hours int not null,
  resolve_hours int not null,
  escalate_to_role text not null default 'admin',
  is_active boolean not null default true,
  updated_at timestamptz not null default now()
);

-- ------------------------------------------------------------------ triggers
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['user_profiles','authorities','departments','road_segments','road_reports','complaint_assignments','image_verification_results']
  loop
    execute format('drop trigger if exists set_updated_at on public.%I', t);
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- Block self-service privilege escalation through the anon/authenticated roles.
create or replace function public.guard_profile_privileges()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if current_setting('role', true) in ('anon','authenticated') then
    if new.role is distinct from old.role or new.is_active is distinct from old.is_active then
      raise exception 'Only administrators can change role or account status';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists guard_profile_privileges on public.user_profiles;
create trigger guard_profile_privileges before update on public.user_profiles
for each row execute function public.guard_profile_privileges();

-- Create a profile for every new auth user. The first account bootstraps as super_admin.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  has_admin boolean;
  assigned_role text := 'citizen';
begin
  select exists (select 1 from public.user_profiles where role in ('admin','super_admin')) into has_admin;
  if not has_admin then
    assigned_role := 'super_admin';
  end if;

  insert into public.user_profiles (id, full_name, phone, role)
  values (
    new.id,
    nullif(new.raw_user_meta_data ->> 'full_name', ''),
    nullif(new.raw_user_meta_data ->> 'phone', ''),
    assigned_role
  )
  on conflict (id) do nothing;

  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- Backfill profiles for auth users that already exist.
insert into public.user_profiles (id, full_name, phone, role)
select u.id,
       nullif(u.raw_user_meta_data ->> 'full_name', ''),
       nullif(u.raw_user_meta_data ->> 'phone', ''),
       case when not exists (select 1 from public.user_profiles where role in ('admin','super_admin')) then 'super_admin' else 'citizen' end
from auth.users u
on conflict (id) do nothing;

-- ------------------------------------------------------------------ functions
create or replace function public.log_audit_event(
  p_action text,
  p_entity_type text,
  p_entity_id uuid default null,
  p_report_id uuid default null,
  p_metadata jsonb default '{}'::jsonb
) returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  actor text;
begin
  select role into actor from public.user_profiles where id = uid;
  insert into public.audit_logs (actor_id, actor_role, action, entity_type, entity_id, report_id, metadata)
  values (uid, actor, p_action, p_entity_type, p_entity_id, p_report_id, coalesce(p_metadata, '{}'::jsonb));
end $$;

create or replace function public.refresh_public_analytics(p_city text default 'Kanpur')
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.public_analytics as pa (
    city, total_reports, resolved_reports, verified_reports, in_progress_reports,
    pending_reports, critical_open_reports, avg_resolution_hours, refreshed_at
  )
  select
    p_city,
    count(*) filter (where is_public and status not in ('rejected','duplicate')),
    count(*) filter (where is_public and status = 'resolved'),
    count(*) filter (where is_public and status in ('verified','authority_assigned','in_progress','repair_completed','awaiting_confirmation','resolved')),
    count(*) filter (where is_public and status in ('authority_assigned','in_progress','repair_completed','awaiting_confirmation')),
    count(*) filter (where is_public and status in ('submitted','ai_verification','pending_review','on_hold','reopened','escalated')),
    count(*) filter (where is_public and severity = 'critical' and status not in ('resolved','rejected','duplicate')),
    avg(extract(epoch from (resolved_at - reported_at)) / 3600.0) filter (where is_public and status = 'resolved' and resolved_at is not null),
    now()
  from public.road_reports
  where city = p_city
  on conflict (city) do update set
    total_reports = excluded.total_reports,
    resolved_reports = excluded.resolved_reports,
    verified_reports = excluded.verified_reports,
    in_progress_reports = excluded.in_progress_reports,
    pending_reports = excluded.pending_reports,
    critical_open_reports = excluded.critical_open_reports,
    avg_resolution_hours = excluded.avg_resolution_hours,
    refreshed_at = excluded.refreshed_at;
end $$;

create or replace function public.get_public_stats()
returns table (
  city text,
  total_reports int,
  resolved_reports int,
  verified_reports int,
  in_progress_reports int,
  pending_reports int,
  critical_open_reports int,
  avg_resolution_hours double precision,
  refreshed_at timestamptz
) language sql stable security definer set search_path = '' as $$
  select pa.city, pa.total_reports, pa.resolved_reports, pa.verified_reports,
         pa.in_progress_reports, pa.pending_reports, pa.critical_open_reports,
         pa.avg_resolution_hours, pa.refreshed_at
  from public.public_analytics pa
  where pa.city = 'Kanpur'
  limit 1;
$$;

-- --------------------------------------------------------------------- views
create or replace view public.public_report_map
with (security_invoker = false) as
select
  r.complaint_id,
  r.category,
  r.severity,
  r.status,
  r.latitude,
  r.longitude,
  r.address,
  r.landmark,
  r.reported_at,
  r.resolved_at,
  r.ai_status,
  r.ownership_status,
  a.name as authority_name
from public.road_reports r
left join public.authorities a on a.id = r.authority_id
where r.is_public
  and r.status not in ('rejected','duplicate');

-- ------------------------------------------------------------------------ RLS
do $$
declare t text;
begin
  foreach t in array array[
    'user_profiles','authorities','departments','maintenance_zones','road_segments','officers','contractors',
    'road_reports','damage_evidence','complaint_updates','complaint_assignments','image_verification_results',
    'duplicate_report_groups','notifications','audit_logs','public_analytics','sla_policies'
  ]
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

grant select on public.user_profiles to authenticated;
drop policy if exists user_profiles_select_own on public.user_profiles;
create policy user_profiles_select_own on public.user_profiles for select to authenticated using (auth.uid() = id);
grant update on public.user_profiles to authenticated;
drop policy if exists user_profiles_update_own on public.user_profiles;
create policy user_profiles_update_own on public.user_profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

grant select on public.road_reports to authenticated;
drop policy if exists road_reports_select_own on public.road_reports;
create policy road_reports_select_own on public.road_reports for select to authenticated
  using (reporter_id = auth.uid() or (is_public and status not in ('rejected','duplicate')));

grant select on public.complaint_updates to authenticated;
drop policy if exists complaint_updates_select on public.complaint_updates;
create policy complaint_updates_select on public.complaint_updates for select to authenticated using (is_public);

grant select, update on public.notifications to authenticated;
drop policy if exists notifications_select_own on public.notifications;
create policy notifications_select_own on public.notifications for select to authenticated using (user_id = auth.uid());
drop policy if exists notifications_update_own on public.notifications;
create policy notifications_update_own on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select, insert on public.audit_logs to authenticated;
drop policy if exists audit_logs_select_staff on public.audit_logs;
create policy audit_logs_select_staff on public.audit_logs for select to authenticated using (actor_id = auth.uid());

-- Functions default to PUBLIC execute; lock each one down to the roles that need it.
revoke all on function public.log_audit_event(text, text, uuid, uuid, jsonb) from public, anon;
grant execute on function public.log_audit_event(text, text, uuid, uuid, jsonb) to authenticated;
revoke all on function public.refresh_public_analytics(text) from public, anon, authenticated;
grant execute on function public.refresh_public_analytics(text) to service_role;
revoke all on function public.get_public_stats() from public;
grant execute on function public.get_public_stats() to anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.guard_profile_privileges() from public, anon, authenticated;
grant select on public.public_report_map to anon, authenticated;

-- ------------------------------------------------------------ storage bucket
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('report-evidence', 'report-evidence', false, 10485760, array['image/jpeg','image/png','image/webp','image/heic'])
on conflict (id) do nothing;

-- ------------------------------------------------------------------- seeds
insert into public.authorities (name, code, authority_type, contact_email, contact_phone, website, notes) values
  ('Kanpur Municipal Corporation', 'KMC', 'municipal', 'commissioner@kmc.up.nic.in', '0512-2530128', 'https://kmc.up.nic.in', 'Owns and maintains city roads, drains and manholes inside the municipal limits.'),
  ('Uttar Pradesh Public Works Department', 'PWD', 'pwd', 'cekanpur@pwd.up.nic.in', '0512-2540178', 'https://pwd.up.nic.in', 'State highways and major district roads outside municipal control.'),
  ('National Highways Authority of India', 'NHAI', 'nhai', 'kanpur.rop@nhai.org', '1033', 'https://nhai.gov.in', 'National highways passing through and around Kanpur.'),
  ('Kanpur Development Authority', 'KDA', 'development_authority', 'info@kda.up.nic.in', '0512-2550101', 'https://kda.up.nic.in', 'Newly developed colonies and authority-built roads.')
on conflict (code) do nothing;

insert into public.departments (authority_id, name, code, description)
select a.id, d.name, d.code, d.description
from public.authorities a
join (values
  ('KMC', 'Roads & Bridges Division', 'KMC-RB', 'Potholes, cracks, broken surfaces and footpaths.'),
  ('KMC', 'Drainage & Sewerage Division', 'KMC-DRN', 'Manholes, storm drains and waterlogging.'),
  ('PWD', 'Construction Division, Kanpur', 'PWD-CD', 'State road construction and repairs.'),
  ('PWD', 'Maintenance Division, Kanpur', 'PWD-MD', 'Routine maintenance of state roads.'),
  ('NHAI', 'Highway Operations Unit', 'NHAI-HO', 'National highway operations and repairs.'),
  ('KDA', 'Infrastructure Wing', 'KDA-INF', 'Roads and services in KDA colonies.')
) as d(authority_code, name, code, description) on d.authority_code = a.code
on conflict (authority_id, name) do nothing;

insert into public.maintenance_zones (name, code, authority_id, city)
select z.name, z.code, a.id, 'Kanpur'
from public.authorities a
join (values
  ('KMC Zone 1 - North', 'KMC-Z1', 'KMC'),
  ('KMC Zone 2 - South', 'KMC-Z2', 'KMC'),
  ('KMC Zone 3 - East', 'KMC-Z3', 'KMC'),
  ('KMC Zone 4 - West', 'KMC-Z4', 'KMC'),
  ('PWD Kanpur Maintenance Zone', 'PWD-Z1', 'PWD'),
  ('NHAI Kanpur Unit', 'NHAI-Z1', 'NHAI'),
  ('KDA Development Zone', 'KDA-Z1', 'KDA')
) as z(name, code, authority_code) on z.authority_code = a.code
where not exists (select 1 from public.maintenance_zones m where m.city = 'Kanpur' and m.code = z.code);

insert into public.road_segments (name, road_code, start_lat, start_lng, end_lat, end_lng, corridor_radius_m, ownership_verified, ownership_source, maintenance_zone_id, department_id, authority_id)
select s.name, s.road_code, s.start_lat, s.start_lng, s.end_lat, s.end_lng, s.radius, s.verified, s.source, mz.id, d.id, a.id
from (values
  ('The Mall Road', 'KMC-MALL', 26.46000, 80.34000, 26.46600, 80.35200, 70, true, 'KMC ward road register', 'KMC-Z3', 'KMC-RB', 'KMC'),
  ('M.G. Road', 'KMC-MGR', 26.45750, 80.33500, 26.45050, 80.33000, 60, true, 'KMC ward road register', 'KMC-Z2', 'KMC-RB', 'KMC'),
  ('Civil Lines Road', 'KMC-CIV', 26.46900, 80.32600, 26.47300, 80.34000, 60, true, 'KMC ward road register', 'KMC-Z1', 'KMC-RB', 'KMC'),
  ('Fazalganj Road', 'KMC-FAZ', 26.44700, 80.32000, 26.44600, 80.30500, 55, true, 'KMC ward road register', 'KMC-Z4', 'KMC-RB', 'KMC'),
  ('Govind Nagar Main Road', 'KMC-GOV', 26.46300, 80.29300, 26.45600, 80.28900, 55, true, 'KMC ward road register', 'KMC-Z4', 'KMC-RB', 'KMC'),
  ('Kakadeo Road', 'KMC-KAK', 26.48200, 80.29000, 26.47700, 80.30500, 55, true, 'KMC ward road register', 'KMC-Z4', 'KMC-RB', 'KMC'),
  ('Kidwai Nagar Road', 'KMC-KID', 26.44000, 80.31500, 26.43700, 80.33000, 55, true, 'KMC ward road register', 'KMC-Z2', 'KMC-DRN', 'KMC'),
  ('Chakeri Road', 'KMC-CHK', 26.43000, 80.36000, 26.44000, 80.37500, 60, true, 'KMC ward road register', 'KMC-Z3', 'KMC-RB', 'KMC'),
  ('Nawabganj Road', 'KMC-NAW', 26.42500, 80.29000, 26.43300, 80.27800, 55, true, 'KMC ward road register', 'KMC-Z4', 'KMC-DRN', 'KMC'),
  ('Panki Road', 'KMC-PNK', 26.44500, 80.25500, 26.45200, 80.27500, 55, false, 'Awaiting ownership confirmation', 'KMC-Z4', null, 'KMC'),
  ('Kalyanpur - IIT Kanpur Road', 'PWD-KAL', 26.50000, 80.23000, 26.49000, 80.27000, 70, true, 'PWD Kanpur division road list', 'PWD-Z1', 'PWD-MD', 'PWD'),
  ('GT Road (NH-19)', 'NH-19', 26.48000, 80.29000, 26.46200, 80.31500, 90, true, 'NHAI highway notification', 'NHAI-Z1', 'NHAI-HO', 'NHAI'),
  ('Kanpur - Lucknow Road (NH-27)', 'NH-27', 26.50500, 80.27500, 26.48000, 80.30500, 90, true, 'NHAI highway notification', 'NHAI-Z1', 'NHAI-HO', 'NHAI'),
  ('Vikas Nagar Road', 'KDA-VIK', 26.47000, 80.30000, 26.47400, 80.31500, 50, true, 'KDA layout plan', 'KDA-Z1', 'KDA-INF', 'KDA'),
  ('Saket Nagar Road', 'KDA-SAK', 26.47800, 80.31500, 26.48100, 80.32600, 50, true, 'KDA layout plan', 'KDA-Z1', 'KDA-INF', 'KDA')
) as s(name, road_code, start_lat, start_lng, end_lat, end_lng, radius, verified, source, zone_code, dept_code, authority_code)
join public.authorities a on a.code = s.authority_code
left join public.departments d on d.code = s.dept_code
left join public.maintenance_zones mz on mz.code = s.zone_code
where not exists (select 1 from public.road_segments rs where rs.road_code = s.road_code);

insert into public.sla_policies (severity, ack_hours, resolve_hours, escalate_to_role) values
  ('critical', 4, 48, 'admin'),
  ('high', 12, 120, 'admin'),
  ('medium', 24, 240, 'admin'),
  ('low', 48, 480, 'admin')
on conflict (severity) do nothing;

select public.refresh_public_analytics('Kanpur');
