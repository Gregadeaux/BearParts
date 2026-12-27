-- Connected apps: programs a person signs in to with their BearParts account
-- through Supabase's OAuth server, such as Claude using BearTools' parts library.
--
-- Supabase gives such an app a token with ALL of the person's access; the only
-- difference is a client_id claim. This closes every table and file to those
-- tokens. All an app can do is ask who the person is: connected_member().
--
-- Apply this BEFORE turning on the OAuth server in the Supabase dashboard.
-- Nothing changes for people using the websites: their tokens have no client_id.

create function public.is_connected_app() returns boolean
language sql stable set search_path = ''
as $$
  select coalesce((select auth.jwt()) ->> 'client_id', '') <> ''
$$;
revoke execute on function public.is_connected_app() from public, anon;
grant execute on function public.is_connected_app() to authenticated, service_role;

-- Every team table and bucket already checks one of these three (0027, 0029).
create or replace function public.is_approved() returns boolean
language sql stable set search_path = ''
as $$
  select not public.is_connected_app()
     and coalesce(public.current_user_role() in ('student', 'lead', 'admin'), false)
$$;

create or replace function public.is_lead_or_admin() returns boolean
language sql stable security definer set search_path = public
as $$
  select not public.is_connected_app() and coalesce(
    (select role in ('admin', 'lead') from public.profiles where id = auth.uid()),
    false
  )
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public
as $$
  select not public.is_connected_app() and coalesce(
    (select role = 'admin' from public.profiles where id = auth.uid()),
    false
  )
$$;

-- Without this, an app could read its person's role. The websites' servers trust
-- that role, some of them before using the service-role key, so an app must look
-- like someone who isn't approved.
create policy "not for connected apps" on public.profiles
  as restrictive for all to authenticated
  using (not (select public.is_connected_app()))
  with check (not (select public.is_connected_app()));

-- The one thing a connected app may ask. No row unless the person is approved now.
create function public.connected_member()
returns table (id uuid, display_name text, role text)
language sql stable security definer set search_path = ''
as $$
  select p.id, p.display_name, p.role from public.profiles p
  where p.id = auth.uid()
    and p.role in ('student', 'lead', 'admin')
    and public.is_connected_app()
$$;
revoke execute on function public.connected_member() from public, anon;
grant execute on function public.connected_member() to authenticated;
