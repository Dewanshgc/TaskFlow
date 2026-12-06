alter table public.profiles
  add column if not exists notification_preferences jsonb not null default '{}'::jsonb;

alter table public.tasks
  add column if not exists reminder_notified_at timestamptz;

create index if not exists tasks_due_reminder_idx
  on public.tasks(reminder_at) where reminder_at is not null and reminder_notified_at is null;

create or replace function public.process_due_task_reminders()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  notification_count integer := 0;
begin
  if auth.uid() is null then
    raise exception 'Sign in to process task reminders';
  end if;

  with due_tasks as (
    update public.tasks task
    set reminder_notified_at = now()
    from public.profiles profile
    where profile.id = auth.uid()
      and coalesce(profile.notification_preferences->>'upcomingDeadlines','true') <> 'false'
      and coalesce(task.assignee_id,task.created_by) = auth.uid()
      and public.is_workspace_member(task.workspace_id)
      and task.archived_at is null
      and task.status <> 'completed'
      and task.reminder_at is not null
      and task.reminder_at <= now()
      and task.reminder_notified_at is null
    returning task.id,task.title,coalesce(task.assignee_id,task.created_by) as recipient_id
  ), inserted as (
    insert into public.notifications(user_id,title,detail,kind,unread)
    select due.recipient_id,'Task reminder',due.title,'deadline',true
    from due_tasks due
    returning id
  )
  select count(*) into notification_count from inserted;

  return notification_count;
end;
$$;

revoke all on function public.process_due_task_reminders() from public;
grant execute on function public.process_due_task_reminders() to authenticated;

create or replace function public.reset_task_reminder_delivery()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.reminder_at is distinct from old.reminder_at then
    new.reminder_notified_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists reset_task_reminder_delivery on public.tasks;
create trigger reset_task_reminder_delivery before update of reminder_at on public.tasks
for each row execute function public.reset_task_reminder_delivery();
