-- Migration 10: Single active announcement banner, automatic archival into logs,
-- updated_at tracking, and automatic per-user notifications when announcements publish.

alter table public.platform_announcements
  add column if not exists updated_at timestamptz not null default now();

create trigger platform_announcements_set_updated_at
  before update on public.platform_announcements
  for each row execute function public.set_updated_at();

-- Keep only the newest active announcement live; move previous active rows into logs
create or replace function private.archive_previous_announcements()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.is_active = true then
    if tg_op = 'UPDATE' and old.is_active = false then
      new.ends_at := null;
    end if;

    update public.platform_announcements
    set is_active = false,
        ends_at = coalesce(ends_at, now())
    where is_active = true
      and id <> new.id;
  elsif tg_op = 'UPDATE' and old.is_active = true and new.is_active = false then
    new.ends_at := coalesce(new.ends_at, now());
  end if;

  return new;
end;
$$;

create trigger platform_announcements_archive_previous
  before insert or update of is_active on public.platform_announcements
  for each row execute function private.archive_previous_announcements();

-- Broadcast an ANNOUNCEMENT notification to every active user on new active publication
create or replace function private.notify_users_on_announcement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.is_active = true then
    insert into public.notifications (user_id, type, title, body, href, metadata)
    select
      u.id,
      'ANNOUNCEMENT',
      new.title,
      new.body,
      '/',
      jsonb_build_object(
        'announcement_id', new.id,
        'severity', new.severity
      )
    from public.users u
    where u.deleted_at is null
      and u.is_suspended = false;
  end if;

  return new;
end;
$$;

create trigger platform_announcements_notify_users
  after insert on public.platform_announcements
  for each row execute function private.notify_users_on_announcement();

revoke all on function private.archive_previous_announcements()
  from public, anon, authenticated;
revoke all on function private.notify_users_on_announcement()
  from public, anon, authenticated;

-- Normalize any pre-existing multiple active rows so only the newest remains active
with ranked as (
  select
    id,
    row_number() over (order by created_at desc, id desc) as rn
  from public.platform_announcements
  where is_active = true
)
update public.platform_announcements pa
set is_active = false,
    ends_at = coalesce(pa.ends_at, now())
from ranked r
where pa.id = r.id
  and r.rn > 1;
