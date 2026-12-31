-- Track where a complaint originated so sensor-derived reports are labelled honestly.
alter table public.road_reports add column if not exists source text not null default 'citizen'
  check (source in ('citizen','sensor'));

create index if not exists road_reports_source_idx on public.road_reports (source);
