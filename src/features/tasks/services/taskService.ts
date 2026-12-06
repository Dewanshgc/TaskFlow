import type { Task, TaskPriority, TaskStatus } from '../../../types/task'
import { supabase } from '../../../lib/supabase'
import { getActiveWorkspace } from '../../../lib/currentWorkspaces'
import { getConfiguredTimezone, toZonedIso, zonedDateKey } from '../../../lib/timezone'

export type TaskQuery = { search: string; status: 'all' | TaskStatus; priority: 'all' | TaskPriority; page: number; pageSize: number; sortBy?:'created_at'|'title'|'priority'|'due_date'; scope?:'important'|'inbox'|'upcoming'|'today' }

async function personalWorkspaceId() {
  return (await getActiveWorkspace()).id
}

function mapTask(row: any): Task {
  return { id: row.id, title: row.title, description: row.description ?? '', status: row.status, priority: row.priority, assignee: row.assignee_id ? String(row.assignee_id).slice(0, 2).toUpperCase() : '—', assigneeId:row.assignee_id ?? undefined, workspaceId:row.workspace_id, dueDate: row.due_date ?? '', category: row.category ?? 'General', starred: row.starred, archivedAt:row.archived_at ?? undefined, reminderAt:row.reminder_at ?? undefined }
}

function toDueDate(value: string) {
  if (!value) return null
  return toZonedIso(value)
}

export interface TaskService {
  list(query: TaskQuery): Promise<{ items: Task[]; total: number }>
  create(input: Omit<Task, 'id'>): Promise<Task>
  update(id: string, patch: Partial<Task>): Promise<Task>
}

export type TaskComment = { id:string; body:string; user_id:string; created_at:string }
export type TaskActivity = { id:string; action:string; details:Record<string,unknown>; created_at:string }

export async function loadTaskActivity(taskId:string) {
  if (!supabase) throw new Error('Supabase is not configured')
  const [comments,activity] = await Promise.all([
    supabase.from('task_comments').select('id,body,user_id,created_at').eq('task_id',taskId).order('created_at'),
    supabase.from('task_activity').select('id,action,details,created_at').eq('task_id',taskId).order('created_at',{ascending:false}).limit(30),
  ])
  if (comments.error) throw comments.error
  if (activity.error) throw activity.error
  return { comments:comments.data as TaskComment[], activity:activity.data as TaskActivity[] }
}

export async function addTaskComment(taskId:string,body:string) {
  if (!supabase) throw new Error('Supabase is not configured')
  const { data:user } = await supabase.auth.getUser()
  if (!user.user) throw new Error('You must be signed in')
  const { error } = await supabase.from('task_comments').insert({ task_id:taskId,user_id:user.user.id,body:body.trim() })
  if (error) throw error
}

export const taskService: TaskService = {
  async list(query) {
    if (!supabase) throw new Error('Supabase is not configured')
    const workspaceId = await personalWorkspaceId()
    let request = supabase.from('tasks').select('*', { count:'exact' }).eq('workspace_id', workspaceId).is('archived_at',null)
    if (query.search) request = request.ilike('title', `%${query.search}%`)
    if (query.status !== 'all') request = request.eq('status', query.status)
    if (query.priority !== 'all') request = request.eq('priority', query.priority)
    if (query.scope) {
      request = request.neq('status','completed')
      if (query.scope === 'important') request = request.or('starred.eq.true,priority.in.(high,critical)')
      if (query.scope === 'inbox') request = request.is('due_date',null)
      if (query.scope === 'today' || query.scope === 'upcoming') {
        const timezone=getConfiguredTimezone()
        const todayKey=zonedDateKey(new Date(),timezone)
        const nextDate=new Date(`${todayKey}T00:00:00Z`); nextDate.setUTCDate(nextDate.getUTCDate()+1)
        const nextKey=nextDate.toISOString().slice(0,10)
        const startKey=query.scope==='today'?todayKey:nextKey
        const endDate=new Date(`${startKey}T00:00:00Z`); endDate.setUTCDate(endDate.getUTCDate()+1)
        const start=toZonedIso(`${startKey}T00:00`,timezone)!
        const end=toZonedIso(`${endDate.toISOString().slice(0,10)}T00:00`,timezone)!
        request=request.gte('due_date',start).lt('due_date',end)
      }
    }
    const start = (query.page - 1) * query.pageSize
    const sortBy = query.sortBy ?? 'created_at'
    const { data, count, error } = await request.order(sortBy, { ascending:sortBy === 'title' || sortBy === 'due_date', nullsFirst:false }).range(start, start + query.pageSize - 1)
    if (error) throw error
    return { items: (data ?? []).map(mapTask), total: count ?? 0 }
  },
  async create(input) {
    if (!supabase) throw new Error('Supabase is not configured')
    const workspaceId = input.workspaceId || await personalWorkspaceId()
    const { data: user } = await supabase.auth.getUser()
    if (!user.user) throw new Error('You must be signed in')
    const { data, error } = await supabase.from('tasks').insert({ workspace_id:workspaceId, title:input.title, description:input.description, status:input.status, priority:input.priority, assignee_id:input.assigneeId || null, category:input.category, due_date:toDueDate(input.dueDate), reminder_at:input.reminderAt ? toDueDate(input.reminderAt) : null, starred:input.starred, created_by:user.user.id }).select('*').single()
    if (error) throw error
    return mapTask(data)
  },
  async update(id, patch) {
    if (!supabase) throw new Error('Supabase is not configured')
    const update: any = {}
    if (patch.title !== undefined) update.title = patch.title
    if (patch.description !== undefined) update.description = patch.description
    if (patch.status !== undefined) update.status = patch.status
    if (patch.priority !== undefined) update.priority = patch.priority
    if (patch.assigneeId !== undefined) update.assignee_id = patch.assigneeId || null
    if (patch.workspaceId !== undefined && patch.workspaceId) update.workspace_id = patch.workspaceId
    if (patch.category !== undefined) update.category = patch.category
    if (patch.dueDate !== undefined) update.due_date = toDueDate(patch.dueDate)
    if (patch.starred !== undefined) update.starred = patch.starred
    if (patch.reminderAt !== undefined) update.reminder_at = patch.reminderAt ? toDueDate(patch.reminderAt) : null
    if (patch.archivedAt !== undefined) update.archived_at = patch.archivedAt || null
    const { data, error } = await supabase.from('tasks').update(update).eq('id', id).select('*').single()
    if (error) throw error
    return mapTask(data)
  },
}
