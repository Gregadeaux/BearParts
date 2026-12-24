-- handle_new_user omits role. Only future signups take this default.
alter table public.profiles
  drop constraint profiles_role_check,
  alter column role set default 'pending',
  add constraint profiles_role_check check (role in ('pending', 'student', 'lead', 'admin'));

-- Read the current profile on every statement so approval and revocation
-- also apply to existing sessions. A missing profile grants nothing.
create function public.is_approved() returns boolean
language sql stable set search_path = ''
as $$
  select coalesce(public.current_user_role() in ('student', 'lead', 'admin'), false)
$$;
revoke execute on function public.is_approved() from public, anon;
grant execute on function public.is_approved() to authenticated, service_role;

-- Pending users can read their own status. Only admins review pending
-- accounts. Keep the existing admin and last-admin checks from 0027.
alter policy "profiles are viewable by team" on public.profiles
  using (id = (select auth.uid()) or (select public.is_admin())
         or ((select public.is_approved()) and role <> 'pending'));
create policy "approved profile updates" on public.profiles
  as restrictive for update to authenticated
  using ((select public.is_approved())) with check ((select public.is_approved()));

-- Restrictive policies AND with each table's existing permissions.
do $$
declare
  team_table text;
begin
  foreach team_table in array array[
    'folders', 'library_parts', 'part_versions', 'parts', 'push_subscriptions',
    'part_comments', 'part_events', 'subgroups', 'tasks', 'task_assignees',
    'task_tags', 'projects', 'task_subtasks', 'task_comments', 'task_attachments',
    'milestones', 'notifications', 'subsystems', 'subsystem_comments', 'bom_items',
    'version_documents', 'onshape_accounts', 'folder_favorites', 'part_verifications'
  ] loop
    execute format(
      'create policy "approved members only" on public.%I as restrictive
       for all to authenticated using ((select public.is_approved()))
       with check ((select public.is_approved()))', team_table);
  end loop;
end $$;

create policy "approved team files" on storage.objects
  as restrictive for all to authenticated
  using (bucket_id <> 'dxf' or (select public.is_approved()))
  with check (bucket_id <> 'dxf' or (select public.is_approved()));
