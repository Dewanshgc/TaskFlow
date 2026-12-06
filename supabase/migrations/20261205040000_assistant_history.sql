create table if not exists public.assistant_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'New conversation',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.assistant_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.assistant_conversations(id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null,
  confirmation jsonb,
  confirmed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists assistant_conversations_user_updated_idx on public.assistant_conversations(user_id,updated_at desc);
create index if not exists assistant_messages_conversation_created_idx on public.assistant_messages(conversation_id,created_at);

alter table public.assistant_conversations enable row level security;
alter table public.assistant_messages enable row level security;

create policy "assistant conversations self access" on public.assistant_conversations
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "assistant messages self read" on public.assistant_messages
  for select using (exists (select 1 from public.assistant_conversations c where c.id = conversation_id and c.user_id = auth.uid()));
create policy "assistant messages self insert" on public.assistant_messages
  for insert with check (exists (select 1 from public.assistant_conversations c where c.id = conversation_id and c.user_id = auth.uid()));
create policy "assistant messages self confirm" on public.assistant_messages
  for update using (exists (select 1 from public.assistant_conversations c where c.id = conversation_id and c.user_id = auth.uid()))
  with check (exists (select 1 from public.assistant_conversations c where c.id = conversation_id and c.user_id = auth.uid()));

grant select, insert, update, delete on public.assistant_conversations to authenticated;
grant select, insert, update on public.assistant_messages to authenticated;

create or replace function public.touch_assistant_conversation()
returns trigger language plpgsql set search_path = public as $$
begin
  update public.assistant_conversations set updated_at = now() where id = new.conversation_id;
  return new;
end; $$;

drop trigger if exists assistant_message_touches_conversation on public.assistant_messages;
create trigger assistant_message_touches_conversation after insert on public.assistant_messages
for each row execute function public.touch_assistant_conversation();
