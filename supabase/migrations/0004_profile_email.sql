-- Mirror auth email onto user_profiles so staff can look up accounts by email
-- (contractor linking, admin views) without querying the auth schema.
alter table public.user_profiles add column if not exists email text;
create unique index if not exists user_profiles_email_key on public.user_profiles (lower(email));

update public.user_profiles p
set email = u.email
from auth.users u
where u.id = p.id and p.email is null;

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

  insert into public.user_profiles (id, email, full_name, phone, role)
  values (
    new.id,
    new.email,
    nullif(new.raw_user_meta_data ->> 'full_name', ''),
    nullif(new.raw_user_meta_data ->> 'phone', ''),
    assigned_role
  )
  on conflict (id) do nothing;

  return new;
end $$;
