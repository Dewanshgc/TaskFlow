create extension if not exists pgcrypto;

create type public.task_status as enum ('todo','in-progress','review','completed');
create type public.task_priority as enum ('low','medium','high','critical');
create type public.workspace_role as enum ('Owner','Admin','Editor','Viewer');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  avatar_url text,
  timezone text not null default 'UTC',
  theme text not null default 'system' check (theme in ('system','light','dark')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type text not null default 'Personal' check (type in ('Personal','Team','Company')),
  description text not null default '',
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.workspace_members (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.workspace_role not null default 'Viewer',
  created_at timestamptz not null default now(),
  primary key (workspace_id,user_id)
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  title text not null,
  description text not null default '',
  status public.task_status not null default 'todo',
  priority public.task_priority not null default 'medium',
  assignee_id uuid references auth.users(id) on delete set null,
  category text not null default 'General',
  due_date timestamptz,
  starred boolean not null default false,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  title text not null,
  starts_at timestamptz,
  ends_at timestamptz,
  all_day boolean not null default false,
  linked_task_id uuid references public.tasks(id) on delete set null,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  detail text not null default '',
  kind text not null default 'activity',
  unread boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.tasks enable row level security;
alter table public.calendar_events enable row level security;
alter table public.notifications enable row level security;

create policy "profiles self read" on public.profiles for select using (auth.uid() = id);
create policy "profiles self update" on public.profiles for update using (auth.uid() = id);

create policy "workspace membership read" on public.workspaces for select using (exists (select 1 from public.workspace_members m where m.workspace_id=id and m.user_id=auth.uid()));
create policy "workspace creator insert" on public.workspaces for insert with check (auth.uid()=created_by);
create policy "workspace admins update" on public.workspaces for update using (exists (select 1 from public.workspace_members m where m.workspace_id=id and m.user_id=auth.uid() and m.role in ('Owner','Admin')));

create policy "member read" on public.workspace_members for select using (exists (select 1 from public.workspace_members m where m.workspace_id=workspace_id and m.user_id=auth.uid()));
create policy "member insert" on public.workspace_members for insert with check (auth.uid()=user_id or exists (select 1 from public.workspace_members m where m.workspace_id=workspace_id and m.user_id=auth.uid() and m.role in ('Owner','Admin')));
create policy "member role update" on public.workspace_members for update using (exists (select 1 from public.workspace_members m where m.workspace_id=workspace_id and m.user_id=auth.uid() and m.role in ('Owner','Admin')));

create policy "task read" on public.tasks for select using (exists (select 1 from public.workspace_members m where m.workspace_id=tasks.workspace_id and m.user_id=auth.uid()));
create policy "task insert" on public.tasks for insert with check (exists (select 1 from public.workspace_members m where m.workspace_id=workspace_id and m.user_id=auth.uid() and m.role in ('Owner','Admin','Editor')));
create policy "task update" on public.tasks for update using (exists (select 1 from public.workspace_members m where m.workspace_id=tasks.workspace_id and m.user_id=auth.uid() and m.role in ('Owner','Admin','Editor')));
create policy "task delete" on public.tasks for delete using (exists (select 1 from public.workspace_members m where m.workspace_id=tasks.workspace_id and m.user_id=auth.uid() and m.role in ('Owner','Admin')));

create policy "event read" on public.calendar_events for select using (exists (select 1 from public.workspace_members m where m.workspace_id=calendar_events.workspace_id and m.user_id=auth.uid()));
create policy "event insert" on public.calendar_events for insert with check (exists (select 1 from public.workspace_members m where m.workspace_id=workspace_id and m.user_id=auth.uid() and m.role in ('Owner','Admin','Editor')));
create policy "event update" on public.calendar_events for update using (exists (select 1 from public.workspace_members m where m.workspace_id=calendar_events.workspace_id and m.user_id=auth.uid() and m.role in ('Owner','Admin','Editor')));
create policy "event delete" on public.calendar_events for delete using (exists (select 1 from public.workspace_members m where m.workspace_id=calendar_events.workspace_id and m.user_id=auth.uid() and m.role in ('Owner','Admin')));

create policy "notification self" on public.notifications for select using (auth.uid()=user_id);
create policy "notification update" on public.notifications for update using (auth.uid()=user_id);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path=public as $$
declare personal_workspace uuid;
begin
  insert into public.profiles(id,full_name,avatar_url) values (new.id,coalesce(new.raw_user_meta_data->>'full_name',''),coalesce(new.raw_user_meta_data->>'avatar_url',''));
  insert into public.workspaces(name,type,description,created_by) values ('Personal','Personal','Your personal workspace',new.id) returning id into personal_workspace;
  insert into public.workspace_members(workspace_id,user_id,role) values (personal_workspace,new.id,'Owner');
  return new;
end; $$;

create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
