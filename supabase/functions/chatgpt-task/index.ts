import { createClient } from 'npm:@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return new Response(JSON.stringify({ error:'Method not allowed' }), { status:405, headers:{...cors,'Content-Type':'application/json'} })

  const authHeader = req.headers.get('Authorization')
  if (!authHeader) return new Response(JSON.stringify({ error:'Missing Authorization bearer token' }), { status:401, headers:{...cors,'Content-Type':'application/json'} })

  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global:{ headers:{ Authorization:authHeader } } })
  const { data:{ user }, error:userError } = await supabase.auth.getUser()
  if (userError || !user) return new Response(JSON.stringify({ error:'Invalid session' }), { status:401, headers:{...cors,'Content-Type':'application/json'} })

  const body = await req.json().catch(() => null) as { title?:string; description?:string; dueDate?:string; priority?:string; workspaceId?:string } | null
  if (!body?.title?.trim()) return new Response(JSON.stringify({ error:'title is required' }), { status:400, headers:{...cors,'Content-Type':'application/json'} })

  let workspaceId = body.workspaceId
  if (!workspaceId) {
    const membership = await supabase.from('workspace_members').select('workspace_id').eq('user_id', user.id).limit(1).single()
    if (membership.error) return new Response(JSON.stringify({ error:'No workspace found' }), { status:400, headers:{...cors,'Content-Type':'application/json'} })
    workspaceId = membership.data.workspace_id
  }

  const { data, error } = await supabase.from('tasks').insert({
    workspace_id:workspaceId,
    title:body.title.trim(),
    description:body.description?.trim() ?? '',
    due_date:body.dueDate ? new Date(body.dueDate).toISOString() : null,
    priority:body.priority && ['low','medium','high','critical'].includes(body.priority) ? body.priority : 'medium',
    status:'todo',
    created_by:user.id,
  }).select('*').single()

  if (error) return new Response(JSON.stringify({ error:error.message }), { status:400, headers:{...cors,'Content-Type':'application/json'} })
  return new Response(JSON.stringify({ task:data }), { status:201, headers:{...cors,'Content-Type':'application/json'} })
})
