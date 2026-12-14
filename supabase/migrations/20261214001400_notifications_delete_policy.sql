-- Allow authenticated users to delete/clear their own notifications
-- and publish full row identity for Realtime DELETE sync.

alter table public.notifications replica identity full;

create policy notifications_delete_own
  on public.notifications
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);
