-- Connected apps (0031). Run with ON_ERROR_STOP on a disposable migrated
-- database with an existing admin. Rolls back all fixtures.
begin;
select set_config('test.admin', (select id::text from public.profiles where role = 'admin' limit 1), true);
insert into public.tasks(title) values ('connected-app-test');
insert into public.pm_spaces(name) values ('connected-app-test');
insert into storage.objects(bucket_id, name) values ('dxf', 'connected-app-test'), ('pm-files', 'connected-app-test');

set local role authenticated;
select set_config('request.jwt.claim.sub', current_setting('test.admin'), true);

-- the admin on the website: unchanged, and not a connected app
select set_config('request.jwt.claims', json_build_object('sub', current_setting('test.admin'), 'role', 'authenticated')::text, true);
do $$ begin
  assert public.is_admin() and public.is_lead_or_admin() and public.is_approved();
  assert exists (select from public.tasks where title = 'connected-app-test');
  assert (select count(*) from storage.objects where name = 'connected-app-test') = 2;
  assert not exists (select from public.connected_member());
end $$;

-- the same admin through a connected app: nothing but their own name and role
select set_config('request.jwt.claims', json_build_object('sub', current_setting('test.admin'), 'role', 'authenticated', 'client_id', 'some-app')::text, true);
do $$
declare t record; found_rows bigint;
begin
  assert not public.is_admin() and not public.is_lead_or_admin() and not public.is_approved();
  assert (select count(*) from public.connected_member() where id = auth.uid() and role = 'admin') = 1;

  -- every table, including ones added after this file was written
  for t in select c.relname as name, c.relrowsecurity from pg_class c
           where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') loop
    assert t.relrowsecurity, format('%s has no row level security', t.name);
    execute format('select count(*) from public.%I', t.name) into found_rows;
    assert found_rows = 0, format('a connected app can read %s', t.name);
    assert exists (
      select from pg_policies p where p.schemaname = 'public' and p.tablename = t.name
        and p.permissive = 'RESTRICTIVE' and p.cmd = 'ALL'
        and (p.with_check like '%is_approved()%' or p.with_check like '%is_connected_app()%')
    ), format('%s does not keep connected apps from writing', t.name);
  end loop;
  assert not exists (select from storage.objects where name = 'connected-app-test');

  update public.profiles set display_name = 'x' where id = auth.uid();
  assert not found;
  begin
    insert into public.tasks(title, created_by) values ('no', auth.uid());
    raise exception 'connected app inserted a task';
  exception when insufficient_privilege then null; end;
  begin
    insert into storage.objects(bucket_id, name) values ('pm-files', 'no');
    raise exception 'connected app uploaded a file';
  exception when insufficient_privilege then null; end;
end $$;

-- access taken away: the app no longer gets an answer
reset role;
select set_config('request.jwt.claims', '', true), set_config('request.jwt.claim.sub', '', true);
insert into auth.users(id, email) values ('00000000-0000-4000-8000-000000000031', 'connected@example.org');
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000031', true),
       set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000031","client_id":"some-app"}', true);
do $$ begin assert not exists (select from public.connected_member()); end $$;
rollback;
