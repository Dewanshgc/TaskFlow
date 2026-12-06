create or replace function public.workspace_recent_activity(target_workspace_ids uuid[])
returns table(workspace_id uuid,activity_id uuid,action text,details jsonb,created_at timestamptz,task_title text)
language sql
stable
security definer
set search_path = public
as $$
  select ranked.workspace_id,ranked.activity_id,ranked.action,ranked.details,ranked.created_at,ranked.task_title
  from (
    select task.workspace_id,activity.id as activity_id,activity.action,activity.details,activity.created_at,task.title as task_title,
      row_number() over (partition by task.workspace_id order by activity.created_at desc) as position
    from public.task_activity activity
    join public.tasks task on task.id = activity.task_id
    where task.workspace_id = any(target_workspace_ids)
      and public.is_workspace_member(task.workspace_id)
  ) ranked
  where ranked.position <= 5
  order by ranked.created_at desc;
$$;

revoke all on function public.workspace_recent_activity(uuid[]) from public;
grant execute on function public.workspace_recent_activity(uuid[]) to authenticated;
