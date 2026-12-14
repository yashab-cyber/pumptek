-- Add optional image attachment metadata on direct messages
-- and private per-conversation attachment storage bucket + RLS policies.

alter table public.messages
  add column if not exists attachment_url text,
  add column if not exists attachment_type text;

alter table public.messages
  add constraint messages_attachment_pair check (
    (attachment_url is null and attachment_type is null)
    or (
      attachment_url is not null
      and attachment_type in ('IMAGE')
      and char_length(attachment_url) <= 500
    )
  );

create or replace function private.try_parse_uuid(p_text text)
returns uuid
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_text is null then
    return null;
  end if;
  return p_text::uuid;
exception
  when invalid_text_representation then
    return null;
end;
$$;

revoke all on function private.try_parse_uuid(text) from public;
grant execute on function private.try_parse_uuid(text) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'attachments',
  'attachments',
  false,
  5242880,
  array['image/png', 'image/jpeg', 'image/webp', 'image/gif']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy pumptek_attachments_select_participant
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'attachments'
    and private.is_conversation_participant(
      private.try_parse_uuid((storage.foldername(name))[1])
    )
  );

create policy pumptek_attachments_insert_participant
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'attachments'
    and (storage.foldername(name))[2] = (select auth.uid())::text
    and private.is_active_user()
    and private.can_send_in_conversation(
      private.try_parse_uuid((storage.foldername(name))[1]),
      (select auth.uid())
    )
  );

create policy pumptek_attachments_delete_sender
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'attachments'
    and (storage.foldername(name))[2] = (select auth.uid())::text
  );
