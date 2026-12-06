import { supabase } from './supabase'

export type CurrentWorkspace = { id: string; name: string; type: 'Personal' | 'Team' | 'Company' }

export async function getCurrentWorkspaces(): Promise<CurrentWorkspace[]> {
  if (!supabase) throw new Error('Supabase is not configured')

  const { data: authData, error: authError } = await supabase.auth.getUser()
  if (authError) throw authError
  if (!authData.user) throw new Error('You must be signed in')

  const { data: memberships, error: membershipError } = await supabase
    .from('workspace_members')
    .select('workspace_id, created_at')
    .eq('user_id', authData.user.id)
    .order('created_at', { ascending: true })
  if (membershipError) throw membershipError
  if (!memberships?.length) throw new Error('No workspace found for this account')

  const ids = memberships.map((membership) => membership.workspace_id)
  const { data: workspaces, error: workspaceError } = await supabase
    .from('workspaces')
    .select('id, name, type')
    .in('id', ids)
  if (workspaceError) throw workspaceError

  const byId = new Map((workspaces ?? []).map((workspace) => [workspace.id, workspace]))
  return ids.flatMap((id) => {
    const workspace = byId.get(id)
    return workspace ? [{ id: workspace.id, name: workspace.name, type: workspace.type as CurrentWorkspace['type'] }] : []
  })
}

export async function getPersonalWorkspace(): Promise<CurrentWorkspace> {
  const workspaces = await getCurrentWorkspaces()
  const workspace = workspaces.find((item) => item.type === 'Personal') ?? workspaces[0]
  if (!workspace) throw new Error('No workspace found for this account')
  return workspace
}

export async function getActiveWorkspace(): Promise<CurrentWorkspace> {
  const workspaces = await getCurrentWorkspaces()
  const selectedId = localStorage.getItem('taskflow-workspace')
  return workspaces.find((item) => item.id === selectedId)
    ?? workspaces.find((item) => item.type === 'Personal')
    ?? workspaces[0]
}
