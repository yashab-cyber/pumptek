-- Migration 9: Universal user X (Twitter) account columns on public.users
-- Allows Community Members, Technology Developers, and Pump.fun Creators to attach an X handle/URL.

alter table public.users
  add column if not exists x_username text,
  add column if not exists x_url text;

alter table public.users
  add constraint users_x_username_format check (
    x_username is null or x_username ~ '^[a-zA-Z0-9_]{1,15}$'
  );

alter table public.users
  add constraint users_x_url_format check (
    x_url is null or x_url ~* '^https://(www\.|mobile\.)?(x|twitter)\.com/[a-zA-Z0-9_]{1,15}(/.*|\?.*)?$'
  );

create index if not exists users_x_username_lower_idx
  on public.users (lower(x_username))
  where x_username is not null and deleted_at is null;

-- Backfill any previously stored creator community_links->>'x' URL cleanly
with extracted as (
  select
    cp.user_id,
    (regexp_match(
      cp.community_links->>'x',
      '^https?://(?:www\.|mobile\.)?(?:x|twitter)\.com/([a-zA-Z0-9_]{1,15})(?:[/?#].*)?$',
      'i'
    ))[1] as handle
  from public.creator_profiles cp
  where cp.community_links ? 'x'
)
update public.users u
set
  x_username = e.handle,
  x_url = 'https://x.com/' || e.handle
from extracted e
where u.id = e.user_id
  and e.handle is not null
  and u.x_username is null
  and u.x_url is null;
