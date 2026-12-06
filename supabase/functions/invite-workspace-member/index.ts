import { createClient } from 'npm:@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const response = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers:{ ...cors, 'Content-Type':'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers:cors })
  if (req.method !== 'POST') return response({ error:'Method not allowed' },405)
  const authorization = req.headers.get('Authorization')
  if (!authorization) return response({ error:'Sign in before inviting a workspace member.' },401)

  const url = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !anonKey || !serviceKey) return response({ error:'Invitation service is not configured.' },503)

  const userClient = createClient(url,anonKey,{ global:{ headers:{ Authorization:authorization } } })
  const { data:auth,error:authError } = await userClient.auth.getUser()
  if (authError || !auth.user) return response({ error:'Your session has expired. Sign in and try again.' },401)

  const input = await req.json().catch(() => null) as { workspaceId?:string; email?:string; role?:string } | null
  const email = input?.email?.trim().toLowerCase()
  const role = input?.role
  if (!input?.workspaceId || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return response({ error:'Enter a valid email address and workspace.' },400)
  if (!['Admin','Editor','Viewer'].includes(role ?? '')) return response({ error:'Invites can assign Admin, Editor, or Viewer roles.' },400)

  const { data:caller,error:membershipError } = await userClient.from('workspace_members').select('role').eq('workspace_id',input.workspaceId).eq('user_id',auth.user.id).maybeSingle()
  if (membershipError) return response({ error:membershipError.message },400)
  if (!caller || !['Owner','Admin'].includes(caller.role)) return response({ error:'Only workspace owners and admins can invite members.' },403)
  if (caller.role === 'Admin' && role === 'Admin') return response({ error:'Admins can invite Editors and Viewers. Only an Owner can grant Admin access.' },403)

  const admin = createClient(url,serviceKey,{ auth:{ autoRefreshToken:false, persistSession:false } })
  const { data:users,error:listError } = await admin.auth.admin.listUsers({ page:1, perPage:1000 })
  if (listError) return response({ error:'Could not check whether this email already has an account.' },502)
  const existing = users.users.find((item) => item.email?.toLowerCase() === email)

  let invitedUser = existing
  if (!invitedUser) {
    const { data:invite,error:inviteError } = await admin.auth.admin.inviteUserByEmail(email,{ data:{ workspace_id:input.workspaceId, workspace_role:role } })
    if (inviteError || !invite.user) return response({ error:inviteError?.message ?? 'The invitation email could not be sent.' },502)
    invitedUser = invite.user
  }

  const { error:insertError } = await admin.from('workspace_members').insert({ workspace_id:input.workspaceId,user_id:invitedUser.id,role })
  if (insertError) {
    if (insertError.code === '23505') return response({ error:'This person is already a workspace member.' },409)
    return response({ error:'The email was sent, but the workspace membership could not be created. Contact an Owner to finish the invite.' },502)
  }

  const { data:preferences } = await admin.from('profiles').select('notification_preferences').eq('id',invitedUser.id).maybeSingle()
  if (preferences?.notification_preferences?.workspaceInvitations !== false) {
    await admin.from('notifications').insert({ user_id:invitedUser.id,title:'Workspace invitation',detail:`You were added to a workspace as ${role}.`,kind:'invite',unread:true })
  }
  return response({ invited:true, email, role })
})
