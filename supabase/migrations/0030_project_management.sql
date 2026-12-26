-- Tables for the standalone project-management app (separate codebase, same
-- Supabase project). Everything is prefixed pm_ so it can't be confused with the
-- original tasks/projects tables, which this migration does not touch.
--
--   space > folder (optional) > list > task > subtask (a task with a parent)
--
-- Roles match the rest of BearParts: pending users see nothing, students read /
-- create / edit, leads and admins also delete and archive.
-- The only ties to manufacturing are pm_spaces.project_id and pm_task_links.

-- ============ structure ============

create table public.pm_spaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 80),
  color text not null default '#6366f1',
  position double precision not null default 0,
  -- optional BearParts project; deleting either side never deletes the other
  project_id uuid references public.projects (id) on delete set null,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Workflow statuses, configurable per space. category is what code may rely on.
create table public.pm_statuses (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.pm_spaces (id) on delete cascade,
  name text not null check (length(name) between 1 and 40),
  color text not null default '#94a3b8',
  category text not null check (category in ('todo', 'in_progress', 'blocked', 'done')),
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  unique (space_id, name),
  unique (id, space_id)
);

create table public.pm_folders (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.pm_spaces (id) on delete restrict,
  name text not null check (length(name) between 1 and 80),
  position double precision not null default 0,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, space_id)
);

-- Spaces and lists only delete when empty; archive them otherwise.
create table public.pm_lists (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.pm_spaces (id) on delete restrict,
  folder_id uuid,
  name text not null check (length(name) between 1 and 80),
  position double precision not null default 0,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, space_id),
  -- same-space folder; deleting it moves its lists up to the space
  foreign key (folder_id, space_id) references public.pm_folders (id, space_id)
    on delete set null (folder_id)
);

create index pm_folders_space_idx on public.pm_folders (space_id, position);
create index pm_lists_space_idx on public.pm_lists (space_id, position);
create index pm_lists_folder_idx on public.pm_lists (folder_id);

-- ============ tasks ============

create table public.pm_tasks (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null,
  space_id uuid not null, -- derived from the list by trigger
  parent_id uuid,
  status_id uuid not null, -- defaults to the space's first status by trigger
  title text not null check (length(title) between 1 and 200),
  description text,
  priority text check (priority in ('urgent', 'high', 'normal', 'low')),
  start_date date,
  due_date date,
  position double precision not null default 0,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  completed_at timestamptz, -- maintained by trigger from the status category
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, list_id),
  foreign key (list_id, space_id) references public.pm_lists (id, space_id) on delete restrict,
  foreign key (status_id, space_id) references public.pm_statuses (id, space_id),
  -- subtasks live in their parent's list and follow it when it moves
  foreign key (parent_id, list_id) references public.pm_tasks (id, list_id)
    on update cascade on delete cascade
);

create index pm_tasks_list_idx on public.pm_tasks (list_id, position);
create index pm_tasks_space_idx on public.pm_tasks (space_id);
create index pm_tasks_parent_idx on public.pm_tasks (parent_id);
create index pm_tasks_status_idx on public.pm_tasks (status_id);
create index pm_tasks_due_idx on public.pm_tasks (due_date) where completed_at is null;

create table public.pm_task_assignees (
  task_id uuid not null references public.pm_tasks (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  primary key (task_id, user_id)
);
create index pm_task_assignees_user_idx on public.pm_task_assignees (user_id);

create table public.pm_tags (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(name) between 1 and 40 and name = lower(btrim(name))),
  color text not null default '#94a3b8',
  created_at timestamptz not null default now()
);

create table public.pm_task_tags (
  task_id uuid not null references public.pm_tasks (id) on delete cascade,
  tag_id uuid not null references public.pm_tags (id) on delete cascade,
  primary key (task_id, tag_id)
);
create index pm_task_tags_tag_idx on public.pm_task_tags (tag_id);

create table public.pm_task_comments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.pm_tasks (id) on delete cascade,
  author_id uuid default auth.uid() references public.profiles (id) on delete set null,
  body text not null check (length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index pm_task_comments_task_idx on public.pm_task_comments (task_id, created_at);

-- Files live in the private pm-files bucket under {task_id}/{random}/{file_name}.
create table public.pm_task_attachments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.pm_tasks (id) on delete cascade,
  file_name text not null check (length(file_name) between 1 and 255),
  path text not null,
  size_bytes bigint not null default 0,
  uploaded_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index pm_task_attachments_task_idx on public.pm_task_attachments (task_id, created_at);

-- Attach a task to something in BearParts. Exactly one target per row; deleting
-- the target drops the link, never the task.
create table public.pm_task_links (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.pm_tasks (id) on delete cascade,
  subsystem_id uuid references public.subsystems (id) on delete cascade,
  library_part_id uuid references public.library_parts (id) on delete cascade,
  part_id uuid references public.parts (id) on delete cascade,
  created_at timestamptz not null default now(),
  check (num_nonnulls(subsystem_id, library_part_id, part_id) = 1),
  unique (task_id, subsystem_id),
  unique (task_id, library_part_id),
  unique (task_id, part_id)
);
create index pm_task_links_subsystem_idx on public.pm_task_links (subsystem_id);
create index pm_task_links_library_part_idx on public.pm_task_links (library_part_id);
create index pm_task_links_part_idx on public.pm_task_links (part_id);

-- ============ calendar, inbox, push ============

create table public.pm_milestones (
  id uuid primary key default gen_random_uuid(),
  space_id uuid references public.pm_spaces (id) on delete cascade, -- null = whole team
  title text not null check (length(title) between 1 and 120),
  date date not null,
  description text,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index pm_milestones_date_idx on public.pm_milestones (date);

-- Separate from BearParts' inbox and push devices, so neither app opens the
-- other's links.
create table public.pm_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  actor_id uuid default auth.uid() references public.profiles (id) on delete set null,
  task_id uuid references public.pm_tasks (id) on delete cascade,
  kind text not null check (kind in ('assigned', 'mention', 'comment', 'status_changed', 'due_soon')),
  title text not null,
  body text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index pm_notifications_user_idx on public.pm_notifications (user_id, created_at desc);

create table public.pm_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

-- ============ triggers ============

create function public.pm_seed_statuses() returns trigger
language plpgsql set search_path = ''
as $$
begin
  insert into public.pm_statuses (space_id, name, color, category, position) values
    (new.id, 'Not started', '#94a3b8', 'todo', 1),
    (new.id, 'In progress', '#3b82f6', 'in_progress', 2),
    (new.id, 'Blocked', '#ef4444', 'blocked', 3),
    (new.id, 'Done', '#10b981', 'done', 4);
  return new;
end;
$$;
create trigger pm_spaces_seed_statuses after insert on public.pm_spaces
  for each row execute function public.pm_seed_statuses();

create function public.pm_tasks_before_write() returns trigger
language plpgsql set search_path = ''
as $$
declare
  old_category text;
  new_category text;
begin
  select space_id into new.space_id from public.pm_lists where id = new.list_id;

  -- moved to another space: land on that space's equivalent status
  if tg_op = 'UPDATE' and new.space_id is distinct from old.space_id
     and new.status_id = old.status_id then
    select category into old_category from public.pm_statuses where id = old.status_id;
    new.status_id := null;
  end if;
  if new.status_id is null then
    select id into new.status_id from public.pm_statuses
      where space_id = new.space_id
      order by (category = old_category) desc nulls last, position, id
      limit 1;
  end if;

  select category into new_category from public.pm_statuses where id = new.status_id;
  new.completed_at := case when new_category = 'done' then coalesce(new.completed_at, now()) end;

  if tg_op = 'UPDATE' and new.parent_id is not null
     and new.parent_id is distinct from old.parent_id and exists (
    with recursive up as (
      select id, parent_id from public.pm_tasks where id = new.parent_id
      union
      select t.id, t.parent_id from public.pm_tasks t join up on t.id = up.parent_id
    )
    select 1 from up where id = new.id
  ) then
    raise exception 'A task cannot be its own subtask' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger pm_tasks_before_write before insert or update on public.pm_tasks
  for each row execute function public.pm_tasks_before_write();

-- archive / restore is lead-only, like parts (0027)
create function public.pm_guard_archive() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.archived_at is distinct from old.archived_at
     and auth.uid() is not null and not public.is_lead_or_admin() then
    raise exception 'Only leads and admins can archive' using errcode = '42501';
  end if;
  return new;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['pm_spaces', 'pm_lists', 'pm_tasks'] loop
    execute format('create trigger %I before update on public.%I
      for each row execute function public.pm_guard_archive()', t || '_guard_archive', t);
  end loop;
  foreach t in array array['pm_spaces', 'pm_folders', 'pm_lists', 'pm_tasks'] loop
    execute format('create trigger %I before update on public.%I
      for each row execute function public.touch_updated_at()', t || '_touch_updated_at', t);
  end loop;
end $$;

-- ============ access ============

do $$
declare t text;
begin
  -- every table: approved members only (0029)
  foreach t in array array[
    'pm_spaces', 'pm_statuses', 'pm_folders', 'pm_lists', 'pm_tasks', 'pm_task_assignees',
    'pm_tags', 'pm_task_tags', 'pm_task_comments', 'pm_task_attachments', 'pm_task_links',
    'pm_milestones', 'pm_notifications', 'pm_push_subscriptions'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "approved members only" on public.%I as restrictive
      for all to authenticated using ((select public.is_approved()))
      with check ((select public.is_approved()))', t);
  end loop;

  -- team reads / creates / edits, leads delete
  foreach t in array array[
    'pm_spaces', 'pm_statuses', 'pm_folders', 'pm_lists', 'pm_tasks',
    'pm_tags', 'pm_task_attachments', 'pm_milestones'
  ] loop
    execute format('create policy "team reads" on public.%I
      for select to authenticated using (true)', t);
    execute format('create policy "team inserts" on public.%I
      for insert to authenticated with check (true)', t);
    execute format('create policy "team updates" on public.%I
      for update to authenticated using (true) with check (true)', t);
    execute format('create policy "leads delete" on public.%I
      for delete to authenticated using ((select public.is_lead_or_admin()))', t);
  end loop;

  -- removing a row from these sets is an edit, not destruction
  foreach t in array array['pm_task_assignees', 'pm_task_tags', 'pm_task_links'] loop
    execute format('create policy "team full access" on public.%I
      for all to authenticated using (true) with check (true)', t);
  end loop;
end $$;

create policy "team reads comments" on public.pm_task_comments
  for select to authenticated using (true);
create policy "authors write comments" on public.pm_task_comments
  for insert to authenticated with check (author_id = (select auth.uid()));
create policy "authors or leads delete comments" on public.pm_task_comments
  for delete to authenticated
  using (author_id = (select auth.uid()) or (select public.is_lead_or_admin()));

create policy "users read own notifications" on public.pm_notifications
  for select to authenticated using (user_id = (select auth.uid()));
create policy "team writes notifications" on public.pm_notifications
  for insert to authenticated with check (actor_id = (select auth.uid()));
create policy "users update own notifications" on public.pm_notifications
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "users delete own notifications" on public.pm_notifications
  for delete to authenticated using (user_id = (select auth.uid()));

create policy "users manage own subscriptions" on public.pm_push_subscriptions
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

insert into storage.buckets (id, name, public) values ('pm-files', 'pm-files', false);
create policy "team reads pm files" on storage.objects
  for select to authenticated
  using (bucket_id = 'pm-files' and (select public.is_approved()));
create policy "team uploads pm files" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'pm-files' and (select public.is_approved()));
create policy "leads delete pm files" on storage.objects
  for delete to authenticated
  using (bucket_id = 'pm-files' and (select public.is_lead_or_admin()));

alter publication supabase_realtime add table
  public.pm_tasks, public.pm_task_comments, public.pm_milestones, public.pm_notifications;
