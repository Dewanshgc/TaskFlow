import { supabase } from '../../../lib/supabase'
import { getActiveWorkspace } from '../../../lib/currentWorkspaces'
import { getConfiguredTimezone, toZonedIso, zonedDateKey } from '../../../lib/timezone'

export type TaskDraft = {
  kind: 'task'
  title: string
  dueDate: string
  dueAt?: string
  priority: 'Low' | 'Medium' | 'High' | 'Critical'
  workspace: string
  workspaceId: string
  description: string
}

export type EventDraft = { kind:'event'; title:string; date:string; time:string; workspace:string; workspaceId:string; startsAt:string; endsAt?:string; allDay:boolean }
export type ConfirmationCard = TaskDraft | EventDraft
export type AssistantReply = { text:string; confirmation?:ConfirmationCard }
export type AssistantContextMessage = { role:'user'|'assistant'; content:string }
export type AssistantConversation = { id:string; title:string; updatedAt:string }
export type AssistantStoredMessage = { id:string; role:'user'|'assistant'; text:string; confirmation?:ConfirmationCard; confirmed:boolean; createdAt:string }
export interface AssistantService {
  send(message:string,history?:AssistantContextMessage[]):Promise<AssistantReply>
  createTask(draft:TaskDraft):Promise<void>
  createEvent(draft:EventDraft):Promise<void>
}

export const assistantService: AssistantService = {
  async send(message,history=[]) {
    if (!supabase) throw new Error('Supabase is not configured.')
    const { data:session } = await supabase.auth.getSession()
    const token = session.session?.access_token
    if (!token) throw new Error('Sign in before using TaskFlow AI.')
    const workspace = await getActiveWorkspace()
    const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/taskflow-assistant`, {
      method:'POST',
      headers:{ Authorization:`Bearer ${token}`, apikey:import.meta.env.VITE_SUPABASE_ANON_KEY, 'Content-Type':'application/json' },
      body:JSON.stringify({ message,history:history.slice(-12),workspaceId:workspace.id,timezone:getConfiguredTimezone() }),
    })
    const result = await response.json().catch(() => null)
    if (!response.ok) throw new Error(result?.error || 'TaskFlow AI could not respond.')
    return result as AssistantReply
  },
  async createTask(draft) {
    if (!supabase) throw new Error('Supabase is not configured.')
    const { data } = await supabase.auth.getSession()
    const token = data.session?.access_token
    if (!token) throw new Error('Sign in before using TaskFlow AI.')
    const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/chatgpt-task`, {
      method:'POST',
      headers:{ Authorization:`Bearer ${token}`, apikey:import.meta.env.VITE_SUPABASE_ANON_KEY, 'Content-Type':'application/json' },
      body:JSON.stringify({ title:draft.title, description:draft.description, priority:draft.priority.toLowerCase(), dueDate:draft.dueAt, workspaceId:draft.workspaceId }),
    })
    const result = await response.json()
    if (!response.ok) throw new Error(result.error || 'Task could not be created.')
  },
  async createEvent(draft) {
    if (!supabase) throw new Error('Supabase is not configured.')
    const { data:auth,error:authError } = await supabase.auth.getUser()
    if (authError) throw authError
    if (!auth.user) throw new Error('Sign in before creating an event.')
    const allDayEnd = draft.allDay ? toZonedIso(`${zonedDateKey(draft.startsAt)}T23:59`,getConfiguredTimezone()) : null
    const defaultTimedEnd = new Date(new Date(draft.startsAt).getTime()+60*60*1000).toISOString()
    const { error } = await supabase.from('calendar_events').insert({
      workspace_id:draft.workspaceId,title:draft.title,starts_at:draft.startsAt,ends_at:draft.endsAt ?? allDayEnd ?? defaultTimedEnd,
      all_day:draft.allDay,created_by:auth.user.id,
    })
    if (error) throw error
  },
}

export async function listAssistantConversations():Promise<AssistantConversation[]> {
  if (!supabase) throw new Error('Supabase is not configured')
  const { data:auth } = await supabase.auth.getUser()
  if (!auth.user) throw new Error('Sign in to load assistant history')
  const { data,error } = await supabase.from('assistant_conversations').select('id,title,updated_at').eq('user_id',auth.user.id).order('updated_at',{ascending:false}).limit(50)
  if (error) throw error
  return (data ?? []).map((item) => ({ id:item.id,title:item.title,updatedAt:item.updated_at }))
}

export async function createAssistantConversation(title:string):Promise<AssistantConversation> {
  if (!supabase) throw new Error('Supabase is not configured')
  const { data:auth } = await supabase.auth.getUser()
  if (!auth.user) throw new Error('Sign in to start an assistant conversation')
  const { data,error } = await supabase.from('assistant_conversations').insert({ user_id:auth.user.id,title:title.trim().slice(0,80) || 'New conversation' }).select('id,title,updated_at').single()
  if (error) throw error
  return { id:data.id,title:data.title,updatedAt:data.updated_at }
}

export async function loadAssistantMessages(conversationId:string):Promise<AssistantStoredMessage[]> {
  if (!supabase) throw new Error('Supabase is not configured')
  const { data,error } = await supabase.from('assistant_messages').select('id,role,content,confirmation,confirmed_at,created_at').eq('conversation_id',conversationId).order('created_at')
  if (error) throw error
  return (data ?? []).map((item) => ({ id:item.id,role:item.role as 'user'|'assistant',text:item.content,confirmation:item.confirmation as ConfirmationCard|undefined,confirmed:Boolean(item.confirmed_at),createdAt:item.created_at }))
}

export async function saveAssistantMessage(conversationId:string,role:'user'|'assistant',text:string,confirmation?:ConfirmationCard) {
  if (!supabase) throw new Error('Supabase is not configured')
  const { data,error } = await supabase.from('assistant_messages').insert({ conversation_id:conversationId,role,content:text,confirmation:confirmation ?? null }).select('id,role,content,confirmation,confirmed_at,created_at').single()
  if (error) throw error
  return { id:data.id,role:data.role as 'user'|'assistant',text:data.content,confirmation:data.confirmation as ConfirmationCard|undefined,confirmed:Boolean(data.confirmed_at),createdAt:data.created_at } satisfies AssistantStoredMessage
}

export async function confirmAssistantMessage(messageId:string) {
  if (!supabase) throw new Error('Supabase is not configured')
  const { error } = await supabase.from('assistant_messages').update({ confirmed_at:new Date().toISOString() }).eq('id',messageId)
  if (error) throw error
}
