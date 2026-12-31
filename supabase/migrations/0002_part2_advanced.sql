-- InfraPulse Part 2: sensor pipeline, authenticity review, smart routing,
-- contractor repairs, notification delivery, SLA escalation, submission packages.

-- ------------------------------------------------------------ sensor devices
create table if not exists public.sensor_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  device_id text not null,
  platform text not null default 'android',
  app_version text,
  device_model text,
  consent_granted_at timestamptz,
  is_active boolean not null default true,
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, device_id)
);

create table if not exists public.sensor_sessions (
  id uuid primary key default gen_random_uuid(),
  device_id uuid not null references public.sensor_devices(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  client_session_id text not null unique,
  started_at timestamptz not null,
  ended_at timestamptz,
  status text not null default 'active' check (status in ('active','completed','aborted')),
  created_at timestamptz not null default now()
);

create table if not exists public.sensor_events (
  id uuid primary key default gen_random_uuid(),
  device_id uuid not null references public.sensor_devices(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid references public.sensor_sessions(id) on delete set null,
  client_event_id text not null,
  detected_at timestamptz not null,
  latitude double precision not null,
  longitude double precision not null,
  gps_accuracy_m double precision,
  speed_mps double precision,
  classification text not null check (classification in ('pothole','speed_breaker','rough_road','unknown')),
  confidence double precision not null check (confidence >= 0 and confidence <= 1),
  severity text check (severity in ('low','medium','high','critical')),
  peak_accel_mps2 double precision,
  peak_gyro_rads double precision,
  features jsonb,
  model_version text,
  verification_status text not null default 'pending'
    check (verification_status in ('pending','corroborated','review_required','rejected','promoted')),
  verification_reason text,
  corroboration_count int not null default 0,
  report_id uuid references public.road_reports(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (device_id, client_event_id)
);

create index if not exists sensor_events_location_idx on public.sensor_events (latitude, longitude);
create index if not exists sensor_events_status_idx on public.sensor_events (verification_status, detected_at desc);
create index if not exists sensor_events_report_idx on public.sensor_events (report_id);
create index if not exists sensor_events_user_idx on public.sensor_events (user_id, detected_at desc);

-- ------------------------------------------------------- routing verification
create table if not exists public.ownership_verification_queue (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null unique references public.road_reports(id) on delete cascade,
  reason text not null,
  candidate_segment_id uuid references public.road_segments(id) on delete set null,
  status text not null default 'open' check (status in ('open','resolved','dismissed')),
  resolved_by uuid references auth.users(id) on delete set null,
  resolved_at timestamptz,
  resolution_note text,
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------ repair workflow
create table if not exists public.repair_tasks (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.road_reports(id) on delete cascade,
  assignment_id uuid references public.complaint_assignments(id) on delete set null,
  contractor_id uuid references public.contractors(id) on delete set null,
  authority_id uuid references public.authorities(id) on delete set null,
  title text not null,
  description text,
  status text not null default 'planned'
    check (status in ('planned','accepted','in_progress','completed','cancelled')),
  priority text not null default 'normal' check (priority in ('low','normal','high','urgent')),
  due_at timestamptz,
  scheduled_for timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  cost_estimate numeric(12,2),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists repair_tasks_report_idx on public.repair_tasks (report_id);
create index if not exists repair_tasks_contractor_idx on public.repair_tasks (contractor_id, status);

create table if not exists public.repair_evidence (
  id uuid primary key default gen_random_uuid(),
  repair_task_id uuid not null references public.repair_tasks(id) on delete cascade,
  report_id uuid not null references public.road_reports(id) on delete cascade,
  uploaded_by uuid references auth.users(id) on delete set null,
  phase text not null check (phase in ('before','progress','after')),
  storage_path text not null,
  file_name text,
  mime_type text,
  file_size_bytes bigint not null default 0,
  sha256 text,
  note text,
  captured_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.repair_comparisons (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.road_reports(id) on delete cascade,
  repair_task_id uuid references public.repair_tasks(id) on delete cascade,
  before_evidence_id uuid references public.repair_evidence(id) on delete set null,
  after_evidence_id uuid references public.repair_evidence(id) on delete set null,
  status text not null default 'pending_review'
    check (status in ('pending_review','ai_assisted','human_verified','inconclusive','failed')),
  verdict text,
  confidence double precision,
  model_version text,
  signals jsonb,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

-- --------------------------------------------- notification delivery + SLA
create table if not exists public.notification_deliveries (
  id uuid primary key default gen_random_uuid(),
  notification_id uuid not null references public.notifications(id) on delete cascade,
  channel text not null check (channel in ('in_app','email','sms','push')),
  provider text,
  status text not null default 'queued'
    check (status in ('queued','sent','delivered','failed','not_configured')),
  provider_message_id text,
  error text,
  attempts int not null default 0,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index if not exists notification_deliveries_notif_idx on public.notification_deliveries (notification_id);

create table if not exists public.escalations (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.road_reports(id) on delete cascade,
  level int not null default 1,
  reason text not null,
  from_role text,
  to_role text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists escalations_report_idx on public.escalations (report_id, created_at desc);

create table if not exists public.authority_submission_packages (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.road_reports(id) on delete cascade,
  authority_id uuid references public.authorities(id) on delete set null,
  generated_by uuid references auth.users(id) on delete set null,
  format text not null default 'json' check (format in ('json','text')),
  payload jsonb not null,
  status text not null default 'draft' check (status in ('draft','submitted_manually','acknowledged')),
  official_reference text,
  official_reference_verified boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists submission_packages_report_idx on public.authority_submission_packages (report_id);

-- ------------------------------------ extra verification columns (additive)
alter table public.image_verification_results add column if not exists ai_generated_score double precision;
alter table public.image_verification_results add column if not exists ai_generated_signals jsonb;
alter table public.image_verification_results add column if not exists metadata_signals jsonb;
alter table public.image_verification_results add column if not exists gps_distance_m double precision;
alter table public.image_verification_results add column if not exists sensor_corroboration_count int not null default 0;

alter table public.road_reports add column if not exists sensor_corroborated boolean not null default false;
alter table public.road_reports add column if not exists review_status text not null default 'unreviewed'
  check (review_status in ('unreviewed','needs_review','cleared','rejected'));

-- ------------------------------------------------------------------ triggers
do $$
declare t text;
begin
  foreach t in array array['sensor_events','repair_tasks','ownership_verification_queue']
  loop
    execute format('drop trigger if exists set_updated_at on public.%I', t);
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- ------------------------------------------------------------------------ RLS
do $$
declare t text;
begin
  foreach t in array array[
    'sensor_devices','sensor_sessions','sensor_events','ownership_verification_queue',
    'repair_tasks','repair_evidence','repair_comparisons','notification_deliveries',
    'escalations','authority_submission_packages'
  ]
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- Device owners may read their own sensor records; all writes go through the server.
grant select on public.sensor_devices to authenticated;
drop policy if exists sensor_devices_select_own on public.sensor_devices;
create policy sensor_devices_select_own on public.sensor_devices for select to authenticated using (user_id = auth.uid());

grant select on public.sensor_events to authenticated;
drop policy if exists sensor_events_select_own on public.sensor_events;
create policy sensor_events_select_own on public.sensor_events for select to authenticated using (user_id = auth.uid());

grant select on public.repair_tasks to authenticated;
drop policy if exists repair_tasks_select_contractor on public.repair_tasks;
create policy repair_tasks_select_contractor on public.repair_tasks for select to authenticated
  using (exists (
    select 1 from public.contractors c where c.id = repair_tasks.contractor_id and c.user_id = auth.uid()
  ));

-- ------------------------------------------------------------ public analytics
create or replace function public.get_public_dashboard()
returns jsonb language sql stable security definer set search_path = '' as $$
  with visible as (
    select r.* from public.road_reports r
    where r.is_public and r.status not in ('rejected','duplicate')
  ),
  by_department as (
    select coalesce(a.name, 'Awaiting authority routing') as authority_name,
           count(*)::int as total,
           count(*) filter (where v.status = 'resolved')::int as resolved,
           round(avg(extract(epoch from (v.resolved_at - v.reported_at)) / 3600.0)
                 filter (where v.status = 'resolved' and v.resolved_at is not null)::numeric, 1) as avg_resolution_hours
    from visible v left join public.authorities a on a.id = v.authority_id
    group by 1 order by total desc limit 12
  ),
  hotspots as (
    select coalesce(nullif(trim(address), ''), landmark, 'Location ' || round(latitude::numeric, 3)::text || ', ' || round(longitude::numeric, 3)::text) as area,
           count(*)::int as reports,
           count(*) filter (where severity in ('high','critical'))::int as high_severity,
           bool_or(status not in ('resolved','rejected','duplicate')) as has_open
    from visible
    group by latitude, longitude, 1
    having count(*) >= 1
    order by high_severity desc, reports desc limit 10
  ),
  monthly as (
    select to_char(date_trunc('month', reported_at), 'YYYY-MM') as month,
           count(*)::int as reported,
           count(*) filter (where status = 'resolved')::int as resolved
    from visible
    where reported_at >= now() - interval '12 months'
    group by 1 order by 1
  ),
  categories as (
    select category, count(*)::int as total from visible group by 1 order by total desc
  )
  select jsonb_build_object(
    'stats', coalesce((select to_jsonb(pa) from public.public_analytics pa where pa.city = 'Kanpur'), '{}'::jsonb),
    'departments', coalesce((select jsonb_agg(to_jsonb(d)) from by_department d), '[]'::jsonb),
    'hotspots', coalesce((select jsonb_agg(to_jsonb(h)) from hotspots h), '[]'::jsonb),
    'monthly', coalesce((select jsonb_agg(to_jsonb(m)) from monthly m), '[]'::jsonb),
    'categories', coalesce((select jsonb_agg(to_jsonb(c)) from categories c), '[]'::jsonb)
  );
$$;

create or replace function public.nearby_public_hazards(
  p_lat double precision,
  p_lng double precision,
  p_radius_m int default 3000,
  p_category text default null,
  p_limit int default 60
) returns table (
  complaint_id text,
  category text,
  severity text,
  status text,
  latitude double precision,
  longitude double precision,
  address text,
  landmark text,
  reported_at timestamptz,
  resolved_at timestamptz,
  authority_name text,
  distance_m double precision
) language sql stable security definer set search_path = '' as $$
  select v.complaint_id, v.category, v.severity, v.status, v.latitude, v.longitude,
         v.address, v.landmark, v.reported_at, v.resolved_at, v.authority_name,
         (6371000 * 2 * asin(sqrt(
           power(sin(radians(v.latitude - p_lat) / 2), 2) +
           cos(radians(p_lat)) * cos(radians(v.latitude)) *
           power(sin(radians(v.longitude - p_lng) / 2), 2)
         )))::double precision as distance_m
  from public.public_report_map v
  where (p_category is null or v.category = p_category)
    and v.latitude between p_lat - (p_radius_m / 111320.0) - 0.001 and p_lat + (p_radius_m / 111320.0) + 0.001
    and v.longitude between p_lng - (p_radius_m / (111320.0 * cos(radians(p_lat)))) - 0.001
                        and p_lng + (p_radius_m / (111320.0 * cos(radians(p_lat)))) + 0.001
  order by distance_m asc
  limit least(greatest(p_limit, 1), 200);
$$;

revoke all on function public.get_public_dashboard() from public;
grant execute on function public.get_public_dashboard() to anon, authenticated;
revoke all on function public.nearby_public_hazards(double precision, double precision, int, text, int) from public;
grant execute on function public.nearby_public_hazards(double precision, double precision, int, text, int) to anon, authenticated;

-- ---------------------------------------------------------- SLA escalation
create or replace function public.run_sla_escalation()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  rec record;
  policy record;
  escalated_count int := 0;
  reminded_count int := 0;
  current_level int;
  staff record;
begin
  for rec in
    select r.id, r.complaint_id, r.severity, r.status, r.reporter_id, r.reported_at, r.authority_id
    from public.road_reports r
    where r.status in ('submitted','ai_verification','pending_review','verified','authority_assigned','in_progress','reopened','on_hold','escalated')
  loop
    select * into policy from public.sla_policies p where p.severity = rec.severity and p.is_active;
    if policy is null then continue; end if;

    -- Senior escalation: resolution window exceeded.
    if rec.reported_at + make_interval(hours => policy.resolve_hours) < now() then
      select coalesce(max(e.level), 0) into current_level from public.escalations e where e.report_id = rec.id;
      if current_level = 0 then
        insert into public.escalations (report_id, level, reason, from_role, to_role)
        values (rec.id, 1, 'Resolution deadline missed for severity ' || rec.severity, 'department_officer', policy.escalate_to_role);
        update public.road_reports set status = 'escalated',
          priority = case when priority = 'urgent' then 'urgent' when severity in ('critical','high') then 'urgent' else 'high' end
        where id = rec.id;
        insert into public.notifications (user_id, report_id, kind, title, body)
        select p.id, rec.id, 'escalated', 'Complaint ' || rec.complaint_id || ' escalated',
               'The resolution deadline passed without a confirmed repair. A senior officer has been notified.'
        from public.user_profiles p where p.role in ('admin','super_admin') and p.is_active;
        if rec.reporter_id is not null then
          insert into public.notifications (user_id, report_id, kind, title, body)
          values (rec.reporter_id, rec.id, 'escalated', 'Complaint ' || rec.complaint_id || ' escalated',
                  'Your complaint missed its repair deadline and was escalated to a senior officer.');
        end if;
        escalated_count := escalated_count + 1;
      elsif current_level < 2 and rec.reported_at + make_interval(hours => policy.resolve_hours * 2) < now() then
        insert into public.escalations (report_id, level, reason, from_role, to_role)
        values (rec.id, 2, 'Still unresolved at second deadline', policy.escalate_to_role, 'super_admin');
        insert into public.notifications (user_id, report_id, kind, title, body)
        select p.id, rec.id, 'escalated', 'Complaint ' || rec.complaint_id || ' escalated to super admin',
               'The complaint remains unresolved after the second deadline.'
        from public.user_profiles p where p.role = 'super_admin' and p.is_active;
        escalated_count := escalated_count + 1;
      end if;

    -- Officer reminder: acknowledgement window exceeded (only once per report/day).
    elsif rec.reported_at + make_interval(hours => policy.ack_hours) < now()
      and not exists (
        select 1 from public.notifications n
        where n.report_id = rec.id and n.kind = 'sla_reminder' and n.created_at > now() - interval '1 day'
      ) then
      insert into public.notifications (user_id, report_id, kind, title, body)
      select p.id, rec.id, 'sla_reminder', 'Overdue acknowledgement: ' || rec.complaint_id,
             'This ' || rec.severity || ' severity complaint has not been acknowledged within ' || policy.ack_hours || ' hours.'
      from public.user_profiles p where p.role in ('admin','super_admin','department_officer') and p.is_active;
      reminded_count := reminded_count + 1;
    end if;
  end loop;

  return jsonb_build_object('escalated', escalated_count, 'reminded', reminded_count, 'ran_at', now());
end $$;

revoke all on function public.run_sla_escalation() from public, anon, authenticated;
grant execute on function public.run_sla_escalation() to service_role;
