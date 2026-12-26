-- Project-management tables (0030). Run with ON_ERROR_STOP on a disposable
-- migrated database with an existing admin. Rolls back all fixtures.
begin;
select set_config('test.admin', (select id::text from public.profiles where role = 'admin' limit 1), true);
select set_config('test.new', gen_random_uuid()::text, true);
insert into auth.users(id, email) values
  (current_setting('test.new')::uuid, current_setting('test.new') || '@example.org');
insert into public.pm_spaces(name) values ('pending cannot see me');
insert into storage.objects(bucket_id, name) values ('pm-files', 'x');

set local role authenticated;
select set_config('request.jwt.claim.sub', current_setting('test.new'), true);
do $$ begin -- pending
  assert not exists (select from public.pm_spaces);
  assert not exists (select from storage.objects where bucket_id = 'pm-files');
  begin
    insert into public.pm_spaces(name) values ('no');
    raise exception 'pending insert succeeded';
  exception when insufficient_privilege then null; end;
end $$;

select set_config('request.jwt.claim.sub', current_setting('test.admin'), true);
update public.profiles set role = 'student' where id = current_setting('test.new')::uuid;
select set_config('request.jwt.claim.sub', current_setting('test.new'), true);
do $$ -- student: structure, triggers, no destruction
declare
  s1 uuid; s2 uuid; f uuid; l1 uuid; l2 uuid; parent uuid; child uuid; sub uuid; proj uuid; fold uuid; r record;
begin
  insert into public.projects(name) values ('pm-test-' || gen_random_uuid()) returning id into proj;
  insert into public.pm_spaces(name, project_id) values ('A', proj) returning id into s1;
  insert into public.pm_spaces(name) values ('B') returning id into s2;
  assert (select count(*) from public.pm_statuses where space_id = s1) = 4;
  insert into public.pm_folders(space_id, name) values (s1, 'F') returning id into f;
  insert into public.pm_lists(space_id, folder_id, name) values (s1, f, 'L1') returning id into l1;
  insert into public.pm_lists(space_id, name) values (s2, 'L2') returning id into l2;
  begin
    insert into public.pm_lists(space_id, folder_id, name) values (s2, f, 'bad');
    raise exception 'cross-space folder accepted';
  exception when foreign_key_violation then null; end;

  insert into public.pm_tasks(list_id, title) values (l1, 'parent') returning id into parent;
  insert into public.pm_tasks(list_id, parent_id, title) values (l1, parent, 'child') returning id into child;
  select t.*, st.category into r from public.pm_tasks t join public.pm_statuses st on st.id = t.status_id where t.id = parent;
  assert r.category = 'todo' and r.space_id = s1 and r.created_by = auth.uid() and r.completed_at is null;
  begin
    update public.pm_tasks set parent_id = child where id = parent;
    raise exception 'cycle accepted';
  exception when check_violation then null; end;
  begin
    update public.pm_tasks set status_id = (select id from public.pm_statuses where space_id = s2 limit 1) where id = parent;
    raise exception 'foreign status accepted';
  exception when foreign_key_violation then null; end;

  update public.pm_tasks set status_id = (select id from public.pm_statuses where space_id = s1 and category = 'done') where id = child;
  assert (select completed_at from public.pm_tasks where id = child) is not null;
  update public.pm_tasks set list_id = l2 where id = parent; -- subtask follows, status maps
  select t.*, st.category, st.space_id status_space into r from public.pm_tasks t join public.pm_statuses st on st.id = t.status_id where t.id = child;
  assert r.list_id = l2 and r.space_id = s2 and r.status_space = s2 and r.category = 'done';

  insert into public.folders(name) values ('pm-test') returning id into fold;
  insert into public.subsystems(name, project_id, folder_id) values ('S', proj, fold) returning id into sub;
  insert into public.pm_task_links(task_id, subsystem_id) values (parent, sub);
  begin
    insert into public.pm_task_links(task_id) values (parent);
    raise exception 'empty link accepted';
  exception when check_violation then null; end;
  insert into public.pm_task_assignees values (parent, auth.uid());
  delete from public.pm_task_assignees where task_id = parent;
  assert found;
  insert into public.pm_notifications(user_id, kind, title, body)
    values (current_setting('test.admin')::uuid, 'assigned', 't', 'b');
  assert not exists (select from public.pm_notifications);

  delete from public.pm_tasks where id = parent;
  assert not found, 'student deleted a task';
  begin
    update public.pm_tasks set archived_at = now() where id = parent;
    raise exception 'student archived';
  exception when insufficient_privilege then null; end;
  perform set_config('test.ids', array[s1, f, l1, parent, sub, proj, s2]::text, true);
end $$;

select set_config('request.jwt.claim.sub', current_setting('test.admin'), true);
update public.profiles set role = 'lead' where id = current_setting('test.new')::uuid;
select set_config('request.jwt.claim.sub', current_setting('test.new'), true);
do $$ -- lead: archive, delete, and isolation from BearParts
declare i uuid[] := current_setting('test.ids')::uuid[];
begin
  update public.pm_tasks set archived_at = now() where id = i[4];
  begin
    delete from public.pm_spaces where id = i[7];
    raise exception 'non-empty space deleted';
  exception when foreign_key_violation then null; end;
  delete from public.pm_folders where id = i[2];
  assert (select folder_id is null and space_id = i[1] from public.pm_lists where id = i[3]);
  delete from public.pm_lists where id = i[3];
  delete from public.pm_spaces where id = i[1];
  assert found and exists (select from public.projects where id = i[6]), 'space delete touched the project';
  delete from public.subsystems where id = i[5];
  assert exists (select from public.pm_tasks where id = i[4]), 'subsystem delete removed the task';
  assert not exists (select from public.pm_task_links where task_id = i[4]);
  delete from public.pm_tasks where id = i[4];
  assert found and not exists (select from public.pm_tasks where parent_id = i[4]);
end $$;
rollback;
