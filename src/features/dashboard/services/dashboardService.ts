import type { Task } from '../../../types/task'
import { supabase } from '../../../lib/supabase'

export type DashboardSummary = { total:number; completed:number; inProgress:number; pending:number; overdue:number; critical:number }
export type DashboardData = { summary:DashboardSummary; tasks:Task[] }
export interface DashboardService { getDashboard():Promise<DashboardData> }

export const dashboardService: DashboardService = {
  async getDashboard() {
    if (!supabase) throw new Error('Supabase is not configured')
    const member = await supabase.from('workspace_members').select('workspace_id').limit(1).single()
    if (member.error) throw member.error
    const rows = await supabase.from('tasks').select('*').eq('workspace_id', member.data.workspace_id)
    if (rows.error) throw rows.error
    const now = Date.now()
    const tasks: Task[] = (rows.data ?? []).map((row:any) => ({ id:row.id,title:row.title,description:row.description ?? '',status:row.status,priority:row.priority,assignee:'—',dueDate:row.due_date ?? '',category:row.category ?? 'General',starred:row.starred }))
    const summary = {
      total:tasks.length,
      completed:tasks.filter((task)=>task.status==='completed').length,
      inProgress:tasks.filter((task)=>task.status==='in-progress').length,
      pending:tasks.filter((task)=>task.status==='todo').length,
      overdue:tasks.filter((task)=>task.dueDate && new Date(task.dueDate).getTime()<now && task.status!=='completed').length,
      critical:tasks.filter((task)=>task.priority==='critical').length,
    }
    return { summary, tasks:tasks.slice(0,8) }
  },
}
