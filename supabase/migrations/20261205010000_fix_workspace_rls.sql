-- Policy expressions must not query workspace_members through its own RLS
-- policies. These SECURITY DEFINER helpers run as the table owner and avoid
-- recursive policy evaluation while still checking the current user's role.
create or replace function public.is_workspace_member(target_workspace uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.workspace_members m
    where m.workspace_id = target_workspace
      and m.user_id = auth.uid()
  );
$$;

create or replace function public.has_workspace_role(target_workspace uuid, allowed_roles public.workspace_role[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.workspace_members m
    where m.workspace_id = target_workspace
      and m.user_id = auth.uid()
      and m.role = any(allowed_roles)
  );
$$;

create or replace function public.is_workspace_creator(target_workspace uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.workspaces w
    where w.id = target_workspace
      and w.created_by = auth.uid()
  );
$$;

revoke all on function public.is_workspace_member(uuid) from public;
revoke all on function public.has_workspace_role(uuid, public.workspace_role[]) from public;
revoke all on function public.is_workspace_creator(uuid) from public;
grant execute on function public.is_workspace_member(uuid) to authenticated;
grant execute on function public.has_workspace_role(uuid, public.workspace_role[]) to authenticated;
grant execute on function public.is_workspace_creator(uuid) to authenticated;

drop policy if exists "workspace membership read" on public.workspaces;
create policy "workspace membership read" on public.workspaces
  for select using (public.is_workspace_member(id) or created_by = auth.uid());

drop policy if exists "workspace admins update" on public.workspaces;
create policy "workspace admins update" on public.workspaces
  for update using (public.has_workspace_role(id, array['Owner','Admin']::public.workspace_role[]));

drop policy if exists "member read" on public.workspace_members;
create policy "member read" on public.workspace_members
  for select using (user_id = auth.uid() or public.is_workspace_member(workspace_id));

drop policy if exists "member insert" on public.workspace_members;
create policy "member insert" on public.workspace_members
  for insert with check (
    (user_id = auth.uid() and public.is_workspace_creator(workspace_id))
    or public.has_workspace_role(workspace_id, array['Owner','Admin']::public.workspace_role[])
  );

drop policy if exists "member role update" on public.workspace_members;
create policy "member role update" on public.workspace_members
  for update
  using (public.has_workspace_role(workspace_id, array['Owner','Admin']::public.workspace_role[]))
  with check (public.has_workspace_role(workspace_id, array['Owner','Admin']::public.workspace_role[]));

-- The client only edits a member's role. Do not grant it access to rewrite
-- membership identities or workspace ownership through the table API.
revoke update on public.workspace_members from authenticated;
grant update (role) on public.workspace_members to authenticated;

drop policy if exists "task read" on public.tasks;
create policy "task read" on public.tasks
  for select using (public.is_workspace_member(workspace_id));

drop policy if exists "task insert" on public.tasks;
create policy "task insert" on public.tasks
  for insert with check (public.has_workspace_role(workspace_id, array['Owner','Admin','Editor']::public.workspace_role[]));

drop policy if exists "task update" on public.tasks;
create policy "task update" on public.tasks
  for update using (public.has_workspace_role(workspace_id, array['Owner','Admin','Editor']::public.workspace_role[]));

drop policy if exists "task delete" on public.tasks;
create policy "task delete" on public.tasks
  for delete using (public.has_workspace_role(workspace_id, array['Owner','Admin']::public.workspace_role[]));

drop policy if exists "event read" on public.calendar_events;
create policy "event read" on public.calendar_events
  for select using (public.is_workspace_member(workspace_id));

drop policy if exists "event insert" on public.calendar_events;
create policy "event insert" on public.calendar_events
  for insert with check (public.has_workspace_role(workspace_id, array['Owner','Admin','Editor']::public.workspace_role[]));

drop policy if exists "event update" on public.calendar_events;
create policy "event update" on public.calendar_events
  for update using (public.has_workspace_role(workspace_id, array['Owner','Admin','Editor']::public.workspace_role[]));

drop policy if exists "event delete" on public.calendar_events;
create policy "event delete" on public.calendar_events
  for delete using (public.has_workspace_role(workspace_id, array['Owner','Admin']::public.workspace_role[]));

-- RLS policies filter row access, but authenticated clients still need the
-- matching SQL privileges before Postgres evaluates those policies.
grant usage on schema public to authenticated;
grant select, insert, update on public.workspaces to authenticated;
grant select, insert on public.workspace_members to authenticated;
grant select, insert, update, delete on public.tasks to authenticated;
grant select, insert, update, delete on public.calendar_events to authenticated;
grant select, update on public.profiles to authenticated;
grant select, update on public.notifications to authenticated;
