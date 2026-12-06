alter table public.tasks
  add column if not exists completed_at timestamptz,
  add column if not exists archived_at timestamptz,
  add column if not exists reminder_at timestamptz;

update public.tasks set completed_at = updated_at
where status = 'completed' and completed_at is null;

create table if not exists public.task_comments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (length(trim(body)) > 0),
  created_at timestamptz not null default now()
);

create table if not exists public.task_activity (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  action text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists tasks_workspace_due_idx on public.tasks(workspace_id, due_date);
create index if not exists tasks_workspace_archived_idx on public.tasks(workspace_id, archived_at);
create index if not exists task_comments_task_created_idx on public.task_comments(task_id, created_at);
create index if not exists task_activity_task_created_idx on public.task_activity(task_id, created_at);

alter table public.task_comments enable row level security;
alter table public.task_activity enable row level security;

create policy "task comments visible to workspace members" on public.task_comments
  for select using (exists (select 1 from public.tasks t where t.id = task_id and public.is_workspace_member(t.workspace_id)));
create policy "task comments writable to task editors" on public.task_comments
  for insert with check (
    user_id = auth.uid() and exists (
      select 1 from public.tasks t where t.id = task_id
      and public.has_workspace_role(t.workspace_id, array['Owner','Admin','Editor']::public.workspace_role[])
    )
  );
create policy "task activity visible to workspace members" on public.task_activity
  for select using (exists (select 1 from public.tasks t where t.id = task_id and public.is_workspace_member(t.workspace_id)));

grant select, insert on public.task_comments to authenticated;
grant select on public.task_activity to authenticated;

create or replace function public.touch_task_and_log_activity()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  changed jsonb := '{}'::jsonb;
begin
  new.updated_at := now();
  if new.status = 'completed' and (tg_op = 'INSERT' or old.status is distinct from 'completed') then
    new.completed_at := now();
  elsif new.status <> 'completed' then
    new.completed_at := null;
  end if;
  if tg_op = 'UPDATE' then
    if new.status is distinct from old.status then changed := changed || jsonb_build_object('status', jsonb_build_object('from', old.status, 'to', new.status)); end if;
    if new.priority is distinct from old.priority then changed := changed || jsonb_build_object('priority', jsonb_build_object('from', old.priority, 'to', new.priority)); end if;
    if new.title is distinct from old.title then changed := changed || jsonb_build_object('title', jsonb_build_object('from', old.title, 'to', new.title)); end if;
    if new.archived_at is distinct from old.archived_at then changed := changed || jsonb_build_object('archived', new.archived_at is not null); end if;
    if changed <> '{}'::jsonb then
      insert into public.task_activity(task_id,user_id,action,details) values (new.id,auth.uid(),'updated',changed);
    end if;
  end if;
  return new;
end; $$;

drop trigger if exists task_touch_and_activity on public.tasks;
create trigger task_touch_and_activity before insert or update on public.tasks
for each row execute function public.touch_task_and_log_activity();

create or replace function public.log_new_task_activity()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.task_activity(task_id,user_id,action,details)
  values (new.id,auth.uid(),'created',jsonb_build_object('title',new.title));
  return new;
end; $$;

drop trigger if exists task_created_activity on public.tasks;
create trigger task_created_activity after insert on public.tasks
for each row execute function public.log_new_task_activity();

create or replace function public.notify_workspace_task_activity()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  task_title text;
  target_workspace uuid;
  activity_text text;
begin
  select title,workspace_id into task_title,target_workspace from public.tasks where id = new.task_id;
  activity_text := case new.action
    when 'created' then 'A task was created: '
    when 'commented' then 'A new comment was added to: '
    else 'A task was updated: '
  end;
  insert into public.notifications(user_id,title,detail,kind,unread)
  select member.user_id,'Workspace task update',activity_text || coalesce(task_title,'Task'),'activity',true
  from public.workspace_members member
  where member.workspace_id = target_workspace
    and member.user_id is distinct from new.user_id;
  return new;
end; $$;

drop trigger if exists task_activity_notification on public.task_activity;
create trigger task_activity_notification after insert on public.task_activity
for each row execute function public.notify_workspace_task_activity();

create or replace function public.notify_task_assignee()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  notification_enabled boolean;
  assignment_changed boolean;
begin
  assignment_changed := tg_op = 'INSERT';
  if tg_op = 'UPDATE' then
    assignment_changed := new.assignee_id is distinct from old.assignee_id;
  end if;
  if new.assignee_id is not null and new.assignee_id is distinct from auth.uid() then
    select coalesce(profile.notification_preferences->>'taskAssignments','true') <> 'false'
      into notification_enabled from public.profiles profile where profile.id = new.assignee_id;
    if assignment_changed and coalesce(notification_enabled,true) then
      insert into public.notifications(user_id,title,detail,kind,unread)
      values (new.assignee_id,'Task assigned to you','You were assigned: ' || new.title,'task',true);
    end if;
  end if;
  return new;
end; $$;

drop trigger if exists task_assignee_notification on public.tasks;
create trigger task_assignee_notification after insert or update of assignee_id on public.tasks
for each row execute function public.notify_task_assignee();

create or replace function public.log_task_comment_activity()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.task_activity(task_id,user_id,action,details)
  values (new.task_id,new.user_id,'commented',jsonb_build_object('comment',left(new.body,240)));
  return new;
end; $$;

drop trigger if exists task_comment_activity on public.task_comments;
create trigger task_comment_activity after insert on public.task_comments
for each row execute function public.log_task_comment_activity();
