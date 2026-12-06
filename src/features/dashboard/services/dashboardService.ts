import type { Task, TaskPriority } from '../../../types/task'
import { supabase } from '../../../lib/supabase'
import { getActiveWorkspace } from '../../../lib/currentWorkspaces'
import { getConfiguredTimezone, toZonedIso, zonedDateKey } from '../../../lib/timezone'

export type DashboardSummary = { total:number; completed:number; inProgress:number; review:number; pending:number; overdue:number; critical:number }
export type DashboardAgendaItem = { id:string; title:string; time:string; detail:string; taskId?:string }
export type DashboardData = { summary:DashboardSummary; tasks:Task[]; agenda:DashboardAgendaItem[]; priorities:Record<TaskPriority,number>; weeklyCompletions:{ day:string; date:string; count:number }[]; displayName:string }
export interface DashboardService { getDashboard():Promise<DashboardData> }

function taskFromRow(row: any): Task {
  return { id:row.id,title:row.title,description:row.description ?? '',status:row.status,priority:row.priority,assignee:'—',assigneeId:row.assignee_id ?? undefined,workspaceId:row.workspace_id,dueDate:row.due_date ?? '',category:row.category ?? 'General',starred:row.starred }
}

export const dashboardService: DashboardService = {
  async getDashboard() {
    if (!supabase) throw new Error('Supabase is not configured')
    const workspace = await getActiveWorkspace()
    const { data:authData, error:authError } = await supabase.auth.getUser()
    if (authError) throw authError
    if (!authData.user) throw new Error('You must be signed in')
    const timezone = getConfiguredTimezone()
    const todayKey = zonedDateKey(new Date(),timezone)
    const nextDate = new Date(`${todayKey}T00:00:00Z`); nextDate.setUTCDate(nextDate.getUTCDate()+1)
    const tomorrowKey = nextDate.toISOString().slice(0,10)
    const today = toZonedIso(`${todayKey}T00:00`,timezone)!
    const tomorrow = toZonedIso(`${tomorrowKey}T00:00`,timezone)!
    const weekStartDate = new Date(`${todayKey}T00:00:00Z`); weekStartDate.setUTCDate(weekStartDate.getUTCDate()-6)
    const weekStartKey = weekStartDate.toISOString().slice(0,10)
    const weekStart = toZonedIso(`${weekStartKey}T00:00`,timezone)!
    const base = () => supabase!.from('tasks').select('id', { count:'exact', head:true }).eq('workspace_id', workspace.id).is('archived_at',null)
    const [total, completed, inProgress, review, pending, overdue, critical, ...priorities] = await Promise.all([
      base(), base().eq('status','completed'), base().eq('status','in-progress'), base().eq('status','review'), base().eq('status','todo'),
      base().neq('status','completed').lt('due_date',new Date().toISOString()), base().eq('priority','critical'),
      base().eq('priority','critical'), base().eq('priority','high'), base().eq('priority','medium'), base().eq('priority','low'),
    ])
    for (const result of [total,completed,inProgress,review,pending,overdue,critical,...priorities]) if (result.error) throw result.error
    const [todayTasks, events, directory, completedThisWeek, profile] = await Promise.all([
      supabase.from('tasks').select('*').eq('workspace_id',workspace.id).is('archived_at',null).gte('due_date',today).lt('due_date',tomorrow).neq('status','completed').order('due_date').limit(8),
      supabase.from('calendar_events').select('id,title,starts_at,all_day').eq('workspace_id',workspace.id).gte('starts_at',today).lt('starts_at',tomorrow).order('starts_at').limit(8),
      supabase.rpc('workspace_member_directory',{target_workspace_ids:[workspace.id]}),
      supabase.from('tasks').select('completed_at').eq('workspace_id',workspace.id).is('archived_at',null).not('completed_at','is',null).gte('completed_at',weekStart).lte('completed_at',new Date().toISOString()),
      supabase.from('profiles').select('full_name').eq('id',authData.user.id).maybeSingle(),
    ])
    if (todayTasks.error) throw todayTasks.error
    if (events.error) throw events.error
    if (directory.error) throw directory.error
    if (completedThisWeek.error) throw completedThisWeek.error
    if (profile.error) throw profile.error
    const weeklyCompletions = Array.from({ length:7 },(_,index) => {
      const date = new Date(`${weekStartKey}T00:00:00Z`); date.setUTCDate(date.getUTCDate()+index)
      const key = date.toISOString().slice(0,10)
      return { date:key,day:new Intl.DateTimeFormat('en',{ weekday:'short',timeZone:timezone }).format(new Date(toZonedIso(`${key}T12:00`,timezone)!)),count:(completedThisWeek.data??[]).filter((row:any) => zonedDateKey(new Date(row.completed_at),timezone)===key).length }
    })
    const names = new Map<string,string>((directory.data ?? []).map((member:any) => [member.user_id,member.full_name]))
    const tasks = (todayTasks.data ?? []).map((row:any) => ({ ...taskFromRow(row),assignee:names.get(row.assignee_id) ?? 'Unassigned' }))
    const agenda: DashboardAgendaItem[] = [
      ...tasks.map((task) => ({ id:task.id,title:task.title,time:new Date(task.dueDate).toLocaleTimeString([], { hour:'numeric', minute:'2-digit',timeZone:timezone }),detail:`${task.category} · ${task.priority} priority`,taskId:task.id })),
      ...(events.data ?? []).map((event: any) => ({ id:event.id,title:event.title,time:event.all_day?'All day':new Date(event.starts_at).toLocaleTimeString([], { hour:'numeric', minute:'2-digit',timeZone:timezone }),detail:'Calendar event' })),
    ].sort((a,b) => a.time.localeCompare(b.time))
    return {
      summary:{ total:total.count ?? 0,completed:completed.count ?? 0,inProgress:inProgress.count ?? 0,review:review.count ?? 0,pending:pending.count ?? 0,overdue:overdue.count ?? 0,critical:critical.count ?? 0 },
      tasks,
      agenda,
      priorities:{ critical:priorities[0].count ?? 0,high:priorities[1].count ?? 0,medium:priorities[2].count ?? 0,low:priorities[3].count ?? 0 },
      weeklyCompletions,
      displayName:profile.data?.full_name || authData.user.user_metadata?.full_name || authData.user.email?.split('@')[0] || '',
    }
  },
}
