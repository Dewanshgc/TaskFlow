create or replace function public.can_set_workspace_role(target_workspace uuid, target_user uuid, next_role public.workspace_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select target_user <> auth.uid() and (
    public.has_workspace_role(target_workspace, array['Owner']::public.workspace_role[])
    or (
      next_role in ('Editor','Viewer')
      and public.has_workspace_role(target_workspace, array['Admin']::public.workspace_role[])
      and exists (
        select 1 from public.workspace_members member
        where member.workspace_id = target_workspace
          and member.user_id = target_user
          and member.role in ('Editor','Viewer')
      )
    )
  );
$$;

revoke all on function public.can_set_workspace_role(uuid,uuid,public.workspace_role) from public;
grant execute on function public.can_set_workspace_role(uuid,uuid,public.workspace_role) to authenticated;

drop policy if exists "member role update" on public.workspace_members;
create policy "member role update" on public.workspace_members
  for update
  using (public.has_workspace_role(workspace_id, array['Owner','Admin']::public.workspace_role[]))
  with check (public.can_set_workspace_role(workspace_id,user_id,role));
