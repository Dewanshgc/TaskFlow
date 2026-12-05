import { supabase } from '../../../lib/supabase'

export type ConfirmationCard =
  | { kind: 'task'; title: string; dueDate: string; priority: 'Low' | 'Medium' | 'High' | 'Critical'; workspace: string }
  | { kind: 'event'; title: string; date: string; time: string; workspace: string }

export type AssistantReply = { text:string; confirmation?:ConfirmationCard }
export interface AssistantService { send(message:string):Promise<AssistantReply> }

export const assistantService:AssistantService={
 async send(message){
  if(!supabase) throw new Error('Supabase is not configured.')
  const session=await supabase.auth.getSession()
  const token=session.data.session?.access_token
  if(!token) throw new Error('Sign in before using TaskFlow AI.')
  const lower=message.toLowerCase()
  const title=lower.includes('interview')?'Java interview preparation':message.trim().replace(/^(add|create|schedule)\s+/i,'')
  const response=await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/chatgpt-task`,{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify({title,description:'Created from TaskFlow AI',priority:'high',dueDate:lower.includes('tomorrow')?new Date(Date.now()+86400000).toISOString():undefined})})
  const result=await response.json()
  if(!response.ok) throw new Error(result.error||'Task could not be created.')
  return {text:'Task created successfully.',confirmation:{kind:'task',title:result.task.title,dueDate:result.task.due_date?new Date(result.task.due_date).toLocaleString():'No due date',priority:'High',workspace:'Personal'}}
 }
}
