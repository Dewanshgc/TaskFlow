import { supabase } from '../../../lib/supabase'

export type WorkspaceRole = 'Owner' | 'Admin' | 'Editor' | 'Viewer'
export type WorkspaceMember = { id:string; name:string; email:string; initials:string; role:WorkspaceRole }
export type Workspace = { id:string; name:string; type:'Personal'|'Team'|'Company'; description:string; taskCount:number; members:WorkspaceMember[]; recentActivity:{id:string;text:string;time:string}[] }
export interface WorkspaceService { list():Promise<Workspace[]>; create(input:Pick<Workspace,'name'|'type'|'description'>):Promise<Workspace>; update(id:string,patch:Partial<Workspace>):Promise<Workspace>; invite(id:string,email:string,role:WorkspaceRole):Promise<void>; updateMemberRole(id:string,memberId:string,role:WorkspaceRole):Promise<void> }

function activityText(action:string,details:Record<string,unknown>,title:string) {
 if(action==='created')return `Task created: ${title}`
 if(action==='commented')return `Comment added to: ${title}`
 const changes=Object.keys(details).filter((key)=>key!=='title').join(', ')
 return changes ? `Task updated (${changes}): ${title}` : `Task updated: ${title}`
}

export const workspaceService:WorkspaceService={
 async list(){
  if(!supabase)throw new Error('Supabase is not configured')
  const {data:user}=await supabase.auth.getUser()
  if(!user.user)throw new Error('You must be signed in')
  const memberships=await supabase.from('workspace_members').select('workspace_id').eq('user_id',user.user.id)
  if(memberships.error)throw memberships.error
  const ids=(memberships.data??[]).map((item:any)=>item.workspace_id)
  if(!ids.length)return[]
  const [rows,members,counts,activity]=await Promise.all([
   supabase.from('workspaces').select('*').in('id',ids),
   supabase.rpc('workspace_member_directory',{target_workspace_ids:ids}),
   Promise.all(ids.map((id:string)=>supabase!.from('tasks').select('id',{count:'exact',head:true}).eq('workspace_id',id).is('archived_at',null))),
   supabase.rpc('workspace_recent_activity',{target_workspace_ids:ids}),
  ])
  if(rows.error)throw rows.error
  if(members.error)throw members.error
  if(activity.error)throw activity.error
  for(const result of counts)if(result.error)throw result.error
  return (rows.data??[]).map((row:any,index:number)=>{
   const memberRows=(members.data??[]).filter((member:any)=>member.workspace_id===row.id)
   const recentActivity=(activity.data??[]).filter((item:any)=>item.workspace_id===row.id).map((item:any)=>({id:item.activity_id,text:activityText(item.action,item.details??{},item.task_title),time:new Date(item.created_at).toLocaleString()}))
   return {id:row.id,name:row.name,type:row.type,description:row.description,taskCount:counts[index].count??0,
    members:memberRows.map((member:any)=>{const name=member.full_name||'Member'; return {id:member.user_id,name,email:member.email,initials:name.split(/\s+/).map((part:string)=>part[0]).join('').slice(0,2).toUpperCase(),role:member.role}}),
    recentActivity}
  })
 },
 async create(input){ if(!supabase)throw new Error('Supabase is not configured'); const {data:user}=await supabase.auth.getUser(); if(!user.user)throw new Error('You must be signed in'); const {data,error}=await supabase.from('workspaces').insert({...input,created_by:user.user.id}).select('*').single(); if(error)throw error; const membership=await supabase.from('workspace_members').insert({workspace_id:data.id,user_id:user.user.id,role:'Owner'}); if(membership.error)throw membership.error; return {id:data.id,name:data.name,type:data.type,description:data.description,taskCount:0,members:[{id:user.user.id,name:'You',email:user.user.email??'',initials:'YOU',role:'Owner'}],recentActivity:[{id:data.id,text:'Workspace created',time:'Just now'}]} },
 async update(id,patch){ if(!supabase)throw new Error('Supabase is not configured'); const {data,error}=await supabase.from('workspaces').update({name:patch.name,type:patch.type,description:patch.description}).eq('id',id).select('*').single(); if(error)throw error; return {id:data.id,name:data.name,type:data.type,description:data.description,taskCount:0,members:[],recentActivity:[]} },
 async invite(id,email,role){ if(!supabase)throw new Error('Supabase is not configured'); const {data}=await supabase.auth.getSession(); const token=data.session?.access_token; if(!token)throw new Error('You must be signed in'); const response=await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/invite-workspace-member`,{method:'POST',headers:{Authorization:`Bearer ${token}`,apikey:import.meta.env.VITE_SUPABASE_ANON_KEY,'Content-Type':'application/json'},body:JSON.stringify({workspaceId:id,email:email.trim().toLowerCase(),role})}); const result=await response.json().catch(()=>({error:'Invitation service returned an invalid response'})); if(!response.ok)throw new Error(result.error||'Could not send the invitation') },
 async updateMemberRole(id,memberId,role){ if(!supabase)throw new Error('Supabase is not configured'); const {error}=await supabase.from('workspace_members').update({role}).eq('workspace_id',id).eq('user_id',memberId); if(error)throw error },
}
