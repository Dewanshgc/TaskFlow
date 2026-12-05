import type { Task, TaskPriority, TaskStatus } from '../../../types/task'
import { supabase } from '../../../lib/supabase'

export type TaskQuery = { search: string; status: 'all' | TaskStatus; priority: 'all' | TaskPriority; page: number; pageSize: number }

async function personalWorkspaceId() {
  if (!supabase) throw new Error('Supabase is not configured')
  const { data, error } = await supabase.from('workspace_members').select('workspace_id').limit(1).single()
  if (error) throw error
  return data.workspace_id as string
}

function mapTask(row: any): Task {
  return { id: row.id, title: row.title, description: row.description ?? '', status: row.status, priority: row.priority, assignee: row.assignee_id ? String(row.assignee_id).slice(0, 2).toUpperCase() : '—', dueDate: row.due_date ?? '', category: row.category ?? 'General', starred: row.starred }
}

export interface TaskService {
  list(query: TaskQuery): Promise<{ items: Task[]; total: number }>
  create(input: Omit<Task, 'id'>): Promise<Task>
  update(id: string, patch: Partial<Task>): Promise<Task>
}

export const taskService: TaskService = {
  async list(query) {
    if (!supabase) throw new Error('Supabase is not configured')
    const workspaceId = await personalWorkspaceId()
    let request = supabase.from('tasks').select('*', { count:'exact' }).eq('workspace_id', workspaceId)
    if (query.search) request = request.ilike('title', `%${query.search}%`)
    if (query.status !== 'all') request = request.eq('status', query.status)
    if (query.priority !== 'all') request = request.eq('priority', query.priority)
    const start = (query.page - 1) * query.pageSize
    const { data, count, error } = await request.order('created_at', { ascending:false }).range(start, start + query.pageSize - 1)
    if (error) throw error
    return { items: (data ?? []).map(mapTask), total: count ?? 0 }
  },
  async create(input) {
    if (!supabase) throw new Error('Supabase is not configured')
    const workspaceId = await personalWorkspaceId()
    const { data: user } = await supabase.auth.getUser()
    if (!user.user) throw new Error('You must be signed in')
    const { data, error } = await supabase.from('tasks').insert({ workspace_id:workspaceId, title:input.title, description:input.description, status:input.status, priority:input.priority, category:input.category, due_date:input.dueDate || null, starred:input.starred, created_by:user.user.id }).select('*').single()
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
    if (patch.category !== undefined) update.category = patch.category
    if (patch.dueDate !== undefined) update.due_date = patch.dueDate || null
    if (patch.starred !== undefined) update.starred = patch.starred
    const { data, error } = await supabase.from('tasks').update(update).eq('id', id).select('*').single()
    if (error) throw error
    return mapTask(data)
  },
}
