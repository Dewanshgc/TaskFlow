import { useState, type FormEvent } from 'react'
import { Building2, Plus, Settings, UserPlus, UsersRound } from 'lucide-react'
import { useWorkspaceMutations, useWorkspaces } from './hooks/useWorkspaces'
import type { Workspace, WorkspaceRole } from './services/workspaceService'

export function WorkspacesPage() {
  const { data = [], isLoading, isError, refetch } = useWorkspaces()
  const mutations = useWorkspaceMutations()
  const [selectedId, setSelectedId] = useState('design')
  const [dialog, setDialog] = useState<'create' | 'invite' | null>(null)
  const selected = data.find((workspace) => workspace.id === selectedId) ?? data[0]
  const currentRole: WorkspaceRole = selected?.members.find((member) => member.id === 'm1')?.role ?? 'Viewer'

  const createWorkspace = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    mutations.create.mutate({ name: String(form.get('name')), type: String(form.get('type')) as Workspace['type'], description: String(form.get('description')) }, { onSuccess: () => setDialog(null) })
  }

  const inviteMember = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selected) return
    const form = new FormData(event.currentTarget)
    mutations.invite.mutate({ id: selected.id, email: String(form.get('email')), role: String(form.get('role')) as WorkspaceRole }, { onSuccess: () => setDialog(null) })
  }

  if (isLoading) return <div className="workspace-loading"><span /><span /><span /></div>
  if (isError) return <div className="workspace-error"><strong>Couldn’t load workspaces</strong><button className="text-button" onClick={() => refetch()}>Retry</button></div>

  return <div className="workspaces-page">
    <header className="workspace-heading"><div><p className="eyebrow">Organization</p><h1>Workspaces</h1></div><button className="primary-button" onClick={() => setDialog('create')}><Plus size={18} />Create workspace</button></header>

    <div className="workspace-layout"><aside className="workspace-list"><header><span>{data.length} workspaces</span></header>{data.map((workspace) => <button className={`workspace-list-item ${selected?.id === workspace.id ? 'active' : ''}`} key={workspace.id} onClick={() => setSelectedId(workspace.id)}><span className="workspace-list-icon"><Building2 size={17} /></span><div><strong>{workspace.name}</strong><small>{workspace.members.length} members · {workspace.taskCount} tasks</small></div></button>)}</aside>

      {selected ? <main className="workspace-detail"><section className="workspace-detail-header"><div className="workspace-detail-icon"><Building2 size={22} /></div><div><p className="eyebrow">{selected.type} workspace</p><h2>{selected.name}</h2><span>{selected.description}</span></div>{currentRole === 'Owner' || currentRole === 'Admin' ? <button className="secondary-button" onClick={() => setDialog('invite')}><UserPlus size={16} />Invite</button> : null}</section>

        <section className="workspace-summary"><article><span>Shared tasks</span><strong>{selected.taskCount}</strong></article><article><span>Members</span><strong>{selected.members.length}</strong></article><article><span>Workspace type</span><strong>{selected.type}</strong></article></section>

        <div className="workspace-detail-grid"><section className="workspace-panel"><header><div><p className="eyebrow">Access</p><h3>Members</h3></div><UsersRound size={18} /></header><div className="member-list">{selected.members.map((member) => <div className="member-row" key={member.id}><span className="member-avatar">{member.initials}</span><div><strong>{member.name}</strong><small>{member.email}</small></div>{currentRole === 'Owner' || currentRole === 'Admin' ? <select value={member.role} disabled={member.role === 'Owner'} onChange={(event) => mutations.role.mutate({ id:selected.id, memberId:member.id, role:event.target.value as WorkspaceRole })}>{['Owner','Admin','Editor','Viewer'].map((role)=><option key={role}>{role}</option>)}</select> : <span className="member-role">{member.role}</span>}</div>)}</div></section>

          <section className="workspace-panel"><header><div><p className="eyebrow">Latest</p><h3>Recent activity</h3></div><Settings size={18} /></header><div className="activity-list">{selected.recentActivity.map((activity) => <div className="activity-row" key={activity.id}><span /><div><strong>{activity.text}</strong><small>{activity.time}</small></div></div>)}</div></section></div>
      </main> : null}</div>

    {dialog ? <div className="dialog-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setDialog(null)}>{dialog === 'create' ? <form className="task-dialog" onSubmit={createWorkspace}><header><div><p className="eyebrow">Organization</p><h2>Create workspace</h2></div><button type="button" onClick={() => setDialog(null)}>×</button></header><div className="task-form-grid"><label className="field"><span>Workspace name</span><input name="name" required placeholder="e.g. Marketing" /></label><label className="field"><span>Workspace type</span><select name="type"><option>Team</option><option>Company</option><option>Personal</option></select></label><label className="field"><span>Description</span><textarea name="description" placeholder="What is this workspace for?" /></label></div><footer><button type="button" className="secondary-button" onClick={() => setDialog(null)}>Cancel</button><button className="primary-button" disabled={mutations.create.isPending}>{mutations.create.isPending ? 'Creating...' : 'Create workspace'}</button></footer></form> : <form className="task-dialog" onSubmit={inviteMember}><header><div><p className="eyebrow">Workspace access</p><h2>Invite member</h2></div><button type="button" onClick={() => setDialog(null)}>×</button></header><div className="task-form-grid"><label className="field"><span>Email address</span><input name="email" type="email" required placeholder="person@example.com" /></label><label className="field"><span>Role</span><select name="role"><option>Editor</option><option>Viewer</option><option>Admin</option></select></label></div><footer><button type="button" className="secondary-button" onClick={() => setDialog(null)}>Cancel</button><button className="primary-button" disabled={mutations.invite.isPending}>{mutations.invite.isPending ? 'Sending...' : 'Send invitation'}</button></footer></form>}</div> : null}
  </div>
}
