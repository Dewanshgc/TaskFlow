import { getCurrentWorkspaces, getPersonalWorkspace } from '../../../lib/currentWorkspaces'
import { supabase } from '../../../lib/supabase'
import { getConfiguredTimezone, toZonedIso, zonedDateKey, zonedTimeKey } from '../../../lib/timezone'

export type CalendarEvent = { id:string; title:string; date:string; startTime?:string; endTime?:string; allDay:boolean; workspace:string; linkedTaskId?:string; type:'event'|'task' }
export interface CalendarService { list(startDate:string,endDate:string,workspace:string):Promise<CalendarEvent[]>; create(event:Omit<CalendarEvent,'id'>):Promise<CalendarEvent>; update(id:string,patch:Partial<CalendarEvent>):Promise<CalendarEvent>; remove(id:string):Promise<void> }

function dateKey(date: Date, timezone:string) {
  return zonedDateKey(date,timezone)
}

function timeKey(date: Date | null, timezone:string) {
  return date ? zonedTimeKey(date,timezone) : undefined
}

function localTimestamp(date: string, time: string, timezone:string) {
  const value = toZonedIso(`${date}T${time}`,timezone)
  if (!value) throw new Error('Enter a valid event date and time')
  return value
}

function mapEvent(row: any, workspaceName: string, timezone:string): CalendarEvent {
  const starts = row.starts_at ? new Date(row.starts_at) : null
  const ends = row.ends_at ? new Date(row.ends_at) : null
  return {
    id: row.id,
    title: row.title,
    date: starts ? dateKey(starts,timezone) : dateKey(new Date(),timezone),
    startTime: starts ? timeKey(starts,timezone) : undefined,
    endTime: ends ? timeKey(ends,timezone) : undefined,
    allDay: row.all_day,
    workspace: workspaceName,
    linkedTaskId: row.linked_task_id ?? undefined,
    type: row.linked_task_id ? 'task' : 'event',
  }
}

export const calendarService: CalendarService = {
  async list(startDate, endDate, workspace) {
    if (!supabase) throw new Error('Supabase is not configured')
    const timezone = getConfiguredTimezone()
    const workspaces = await getCurrentWorkspaces()
    const visibleWorkspaces = workspace === 'All workspaces' ? workspaces : workspaces.filter((item) => item.name === workspace)
    if (!visibleWorkspaces.length) return []

    const start = localTimestamp(startDate,'00:00',timezone)
    const end = localTimestamp(endDate,'00:00',timezone)
    const workspaceIds = visibleWorkspaces.map((item) => item.id)
    const [events, tasks] = await Promise.all([
      supabase.from('calendar_events').select('*').in('workspace_id', workspaceIds).gte('starts_at', start).lt('starts_at', end),
      supabase.from('tasks').select('id,title,due_date,workspace_id').in('workspace_id', workspaceIds).is('archived_at',null).neq('status','completed').gte('due_date',start).lt('due_date',end),
    ])
    if (events.error) throw events.error
    if (tasks.error) throw tasks.error
    const names = new Map(visibleWorkspaces.map((item) => [item.id, item.name]))
    const eventRows = events.data ?? []
    const linkedTasks = new Set(eventRows.map((row:any) => row.linked_task_id).filter(Boolean))
    const taskEvents = (tasks.data ?? []).filter((task:any) => !linkedTasks.has(task.id)).map((task:any):CalendarEvent => {
      const due = new Date(task.due_date)
      return { id:task.id,title:task.title,date:dateKey(due,timezone),startTime:timeKey(due,timezone),allDay:false,workspace:names.get(task.workspace_id) ?? 'Workspace',linkedTaskId:task.id,type:'task' }
    })
    return [...eventRows.map((row: any) => mapEvent(row, names.get(row.workspace_id) ?? 'Workspace',timezone)), ...taskEvents]
  },
  async create(event) {
    if (!supabase) throw new Error('Supabase is not configured')
    const timezone = getConfiguredTimezone()
    const workspaces = await getCurrentWorkspaces()
    const target = workspaces.find((item) => item.name === event.workspace) ?? await getPersonalWorkspace()
    const { data: authData, error: authError } = await supabase.auth.getUser()
    if (authError) throw authError
    if (!authData.user) throw new Error('You must be signed in')
    const starts = event.allDay ? localTimestamp(event.date, '00:00',timezone) : localTimestamp(event.date, event.startTime || '09:00',timezone)
    const ends = event.allDay ? localTimestamp(event.date, '23:59',timezone) : localTimestamp(event.date, event.endTime || event.startTime || '10:00',timezone)
    const { data, error } = await supabase.from('calendar_events').insert({
      workspace_id: target.id, title: event.title, starts_at: starts, ends_at: ends,
      all_day: event.allDay, created_by: authData.user.id,
    }).select('*').single()
    if (error) throw error
    return mapEvent(data, target.name,timezone)
  },
  async update(id, patch) {
    if (!supabase) throw new Error('Supabase is not configured')
    const timezone = getConfiguredTimezone()
    const { data: existing, error: readError } = await supabase.from('calendar_events').select('*').eq('id', id).single()
    if (readError) throw readError

    const update: Record<string, unknown> = {}
    if (patch.title !== undefined) update.title = patch.title
    if (patch.workspace !== undefined) {
      const workspace = (await getCurrentWorkspaces()).find((item) => item.name === patch.workspace)
      if (!workspace) throw new Error('Select a workspace you belong to')
      update.workspace_id = workspace.id
    }

    const previousStart = existing.starts_at ? new Date(existing.starts_at) : new Date()
    const previousEnd = existing.ends_at ? new Date(existing.ends_at) : previousStart
    const date = patch.date ?? dateKey(previousStart,timezone)
    const startTime = patch.startTime ?? timeKey(previousStart,timezone) ?? '09:00'
    const endTime = patch.endTime ?? timeKey(previousEnd,timezone) ?? startTime
    const allDay = patch.allDay ?? existing.all_day
    if (patch.date !== undefined || patch.startTime !== undefined || patch.endTime !== undefined || patch.allDay !== undefined) {
      update.starts_at = localTimestamp(date, allDay ? '00:00' : startTime,timezone)
      update.ends_at = localTimestamp(date, allDay ? '23:59' : endTime,timezone)
    }

    const { data, error } = await supabase.from('calendar_events').update(update).eq('id', id).select('*').single()
    if (error) throw error
    const names = new Map((await getCurrentWorkspaces()).map((item) => [item.id, item.name]))
    return mapEvent(data, names.get(data.workspace_id) ?? 'Workspace',timezone)
  },
  async remove(id) {
    if (!supabase) throw new Error('Supabase is not configured')
    const { error } = await supabase.from('calendar_events').delete().eq('id', id)
    if (error) throw error
  },
}
