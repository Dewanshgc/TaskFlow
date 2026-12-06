# TaskFlow

TaskFlow is a React, TypeScript, Supabase task and calendar app using an adaptive violet design system.

## Local development

Configure `.env.local` with `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, then run:

```text
npm install
npm run dev
npm run lint
npm run build
```

## Database setup

Apply Supabase migrations in timestamp order. The task lifecycle migration adds reminder/archive/completion timestamps, comments, and activity history. The workspace role migration restricts which roles an Admin can assign. Authenticated users need the grants and RLS policies defined in the workspace RLS migration before task queries work.

## Current feature scope

- Supabase login, registration, password reset, protected routes, and profile settings.
- Task creation, editing, inline status/priority changes, search, filters, sorting, server pagination, bulk status changes, starring, reminders, archiving, comments, and activity history.
- Table, list, and Kanban task views; Today, Upcoming, Inbox, Important, and Completed filters.
- Workspace selection, workspace creation, role-aware membership display, and workspace role editing.
- Workspace invitation emails through the `invite-workspace-member` Supabase Edge Function.
- Month, week, day, and agenda calendar views, event CRUD, and task deadline overlays.
- System/light/dark themes with local-first initialization and authenticated profile synchronization.
- Database-backed dashboard counts, task status/priority distribution, today's agenda, and timezone-aware seven-day completion trend.
- Assignment, task/comment activity, workspace invitation, and due-reminder notifications, with read state and profile-backed notification preferences.

The assistant sends conversation context to the server-side `taskflow-assistant` Supabase Edge Function, which calls OpenAI and returns task or event proposals for explicit user confirmation. The provider key is never sent to the browser. For local Edge Function development, place `OPENAI_API_KEY` in the ignored `supabase/functions/.env`; for production, set the Supabase secret. Deploy with `supabase functions deploy taskflow-assistant`; optionally set `OPENAI_MODEL` to override the default. Task proposals save through `chatgpt-task`; event proposals save through the calendar table with the user's workspace access enforced by RLS. Deploy invitations with `supabase functions deploy invite-workspace-member` and configure Supabase Auth email delivery before testing workspace invitations.

## Production

Deploy the frontend through the linked Vercel project after the required Supabase migrations are applied. The Vercel rewrite sends client-side routes to `index.html`. Configure the same Supabase public URL and anon key in Vercel's environment settings.
