create or replace function public.workspace_member_directory(target_workspace_ids uuid[])
returns table(workspace_id uuid,user_id uuid,role public.workspace_role,full_name text,email text)
language sql
stable
security definer
set search_path = public, auth
as $$
  select m.workspace_id,m.user_id,m.role,
    coalesce(nullif(trim(p.full_name),''),split_part(coalesce(u.email,''),'@',1),'Member') as full_name,
    coalesce(u.email,'') as email
  from public.workspace_members m
  join auth.users u on u.id=m.user_id
  left join public.profiles p on p.id=m.user_id
  where m.workspace_id = any(target_workspace_ids)
    and public.is_workspace_member(m.workspace_id)
  order by m.created_at;
$$;

revoke all on function public.workspace_member_directory(uuid[]) from public;
grant execute on function public.workspace_member_directory(uuid[]) to authenticated;
