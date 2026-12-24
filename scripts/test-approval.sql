-- Run on a disposable migrated database with an existing admin. Rolls back all fixtures.
begin;
select set_config('test.admin', (select id::text from public.profiles where role = 'admin' limit 1), true);
select set_config('test.new', gen_random_uuid()::text, true);
insert into auth.users(id, email) values
  (current_setting('test.new')::uuid, current_setting('test.new') || '@example.org');
insert into public.tasks(title) values (current_setting('test.new'));
insert into storage.objects(bucket_id, name) values ('dxf', current_setting('test.new'));

set local role authenticated;
select set_config('request.jwt.claim.sub', current_setting('test.new'), true);
do $$
begin
  assert public.current_user_role() = 'pending';
  assert (select count(*) from public.profiles) = 1;
  assert not exists (select from public.tasks);
  assert not exists (select from storage.objects where bucket_id = 'dxf');
  update public.profiles set role = 'admin' where id = auth.uid();
  assert not found;
  begin
    insert into public.tasks(title, created_by) values ('blocked', auth.uid());
    raise exception 'pending insert succeeded';
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claim.sub', current_setting('test.admin'), true);
update public.profiles set role = 'student' where id = current_setting('test.new')::uuid;
select set_config('request.jwt.claim.sub', current_setting('test.new'), true);
do $$
begin
  assert public.current_user_role() = 'student';
  assert exists (select from public.tasks where title = current_setting('test.new'));
  assert exists (select from storage.objects where name = current_setting('test.new'));
  insert into public.tasks(title, created_by) values ('approved', auth.uid());
end $$;

select set_config('request.jwt.claim.sub', current_setting('test.admin'), true);
update public.profiles set role = 'pending' where id = current_setting('test.new')::uuid;
select set_config('request.jwt.claim.sub', current_setting('test.new'), true);
do $$
begin
  assert not exists (select from public.tasks);
  assert not exists (select from storage.objects where bucket_id = 'dxf');
end $$;
rollback;
