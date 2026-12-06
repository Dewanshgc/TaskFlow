import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm, useWatch } from 'react-hook-form'
import { Archive, Check, ChevronLeft, ChevronRight, LayoutGrid, List, Plus, Search, Star, Table2 } from 'lucide-react'
import type { Task, TaskPriority, TaskStatus } from '../../types/task'
import { useCreateTask, useTasks, useUpdateTask } from './hooks/useTasks'
import { addTaskComment, loadTaskActivity, type TaskQuery } from './services/taskService'
import { getConfiguredTimezone, zonedDateTimeInput } from '../../lib/timezone'
import { taskSchema, type TaskFormValues } from './taskSchema'
import { useWorkspaces } from '../workspaces/hooks/useWorkspaces'
import { useAuth } from '../../hooks/useAuth'

const statusLabels: Record<TaskStatus, string> = { todo: 'Pending', 'in-progress': 'In progress', review: 'Review', completed: 'Completed' }

function getErrorMessage(error: unknown, fallback: string) {
  if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string') return error.message
  return fallback
}

export function TaskManagementPage({ initialStatus = 'all',initialSearch='',openOnMount=false,focusReminder=false }: { initialStatus?: TaskQuery['status']; initialSearch?:string; openOnMount?:boolean; focusReminder?:boolean }) {
  const [query, setQuery] = useState<TaskQuery>({ search: initialSearch, status: initialStatus, priority: 'all', page: 1, pageSize: 8 })
  const [view, setView] = useState<'table' | 'list' | 'kanban'>(() => {
    const preferred = localStorage.getItem('taskflow-default-view')
    return preferred === 'list' || preferred === 'kanban' ? preferred : 'table'
  })
  const [selected, setSelected] = useState<string[]>([])
  const [detailTask, setDetailTask] = useState<Task | null>(null)
  const [editingTask, setEditingTask] = useState<Task | null>(null)
  const { data:workspaces = [] } = useWorkspaces()
  const {user}=useAuth()
  const selectedWorkspace = workspaces.find((item) => item.id === localStorage.getItem('taskflow-workspace')) ?? workspaces.find((item) => item.type === 'Personal')
  const currentRole=selectedWorkspace?.members.find((member)=>member.id===user?.id)?.role??'Viewer'
  const canEditTasks=currentRole!=='Viewer'
  const editableWorkspaces=user?workspaces.filter((workspace)=>workspace.members.find((member)=>member.id===user.id)?.role!=='Viewer'):[]
  const defaultTaskWorkspace=editableWorkspaces.find((item)=>item.id===selectedWorkspace?.id)??editableWorkspaces[0]
  const [dialogOpen, setDialogOpen] = useState(openOnMount)
  const form = useForm<TaskFormValues>({
    resolver: zodResolver(taskSchema),
    defaultValues: { title: '', description: '', workspaceId:defaultTaskWorkspace?.id ?? '', status: 'todo', priority: 'medium', dueDate: '', reminderAt:'', assigneeId:'', category: 'General', starred: false },
  })
  const formWorkspaceId=useWatch({control:form.control,name:'workspaceId'})
  const formWorkspace=editableWorkspaces.find((item)=>item.id===formWorkspaceId)??defaultTaskWorkspace
  const formAssignees=formWorkspace?.members??[]
  const assignees=selectedWorkspace?.members??[]
  const { data, isLoading, isError, error, refetch } = useTasks(query)
  const createTask = useCreateTask()
  const updateTask = useUpdateTask()
  const items = (data?.items ?? []).map((task) => ({ ...task, assignee:assignees.find((member) => member.id === task.assigneeId)?.name ?? task.assignee }))
  const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / query.pageSize))

  const toggleSelected = (id: string) => setSelected((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id])

  const saveTask = form.handleSubmit((values) => {
    const payload = {
      title: values.title,
      description: values.description,
      workspaceId:values.workspaceId||defaultTaskWorkspace?.id,
      status: values.status,
      priority: values.priority,
      assignee: formAssignees.find((member) => member.id === values.assigneeId)?.name ?? '',
      assigneeId: values.assigneeId,
      dueDate: values.dueDate,
      reminderAt:values.reminderAt,
      category: values.category,
      starred: values.starred,
    }
    const onSuccess = () => {
      form.reset(); createTask.reset(); updateTask.reset(); setDialogOpen(false); setEditingTask(null); setDetailTask(null)
      if(payload.workspaceId&&payload.workspaceId!==selectedWorkspace?.id){localStorage.setItem('taskflow-workspace',payload.workspaceId);window.location.reload()}
    }
    if (editingTask) updateTask.mutate({ id:editingTask.id, patch:payload }, { onSuccess })
    else createTask.mutate(payload, { onSuccess })
  })

  const openDetails = (task: Task) => setDetailTask(task)
  const archiveTask = (task:Task) => updateTask.mutate({ id:task.id, patch:{ archivedAt:new Date().toISOString() } }, { onSuccess:() => setDetailTask(null) })
  const openEdit = (task: Task) => {
    setEditingTask(task)
    const dueDate = task.dueDate ? zonedDateTimeInput(task.dueDate) : ''
    const reminderAt = task.reminderAt ? zonedDateTimeInput(task.reminderAt) : ''
    form.reset({ title:task.title, description:task.description, workspaceId:task.workspaceId??selectedWorkspace?.id??'', status:task.status, priority:task.priority, dueDate, reminderAt, assigneeId:task.assigneeId ?? '', category:task.category, starred:task.starred })
    setDialogOpen(true)
  }

  const bulkComplete = () => {
    selected.forEach((id) => updateTask.mutate({ id, patch: { status: 'completed' } }))
    setSelected([])
  }

  return <div className="tasks-page">
    <header className="tasks-heading"><div><p className="eyebrow">Workspace</p><h1>{initialStatus === 'completed' ? 'Completed tasks' : 'My Tasks'}</h1></div>{canEditTasks ? <button className="primary-button" onClick={() => { createTask.reset(); setEditingTask(null); form.reset({...form.getValues(),workspaceId:defaultTaskWorkspace?.id??''}); setDialogOpen(true) }}><Plus size={18} />Add task</button> : null}</header>

    <section className="task-toolbar">
      <label className="task-search"><Search size={17} /><input value={query.search} onChange={(event) => setQuery((current) => ({ ...current, search: event.target.value, page: 1 }))} placeholder="Search tasks" /></label>
      <select aria-label="Filter status" value={query.status} onChange={(event) => setQuery((current) => ({ ...current, status: event.target.value as TaskQuery['status'], page: 1 }))}><option value="all">All status</option><option value="todo">Pending</option><option value="in-progress">In progress</option><option value="review">Review</option><option value="completed">Completed</option></select>
      <select aria-label="Filter priority" value={query.priority} onChange={(event) => setQuery((current) => ({ ...current, priority: event.target.value as TaskQuery['priority'], page: 1 }))}><option value="all">All priority</option><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option></select>
      <select aria-label="Sort tasks" value={query.sortBy ?? 'created_at'} onChange={(event) => setQuery((current) => ({ ...current, sortBy:event.target.value as NonNullable<TaskQuery['sortBy']>, page:1 }))}><option value="created_at">Newest</option><option value="title">Title</option><option value="priority">Priority</option><option value="due_date">Due date</option></select>
      <div className="view-switcher"><button className={view === 'table' ? 'active' : ''} onClick={() => setView('table')} aria-label="Table view"><Table2 size={16} /></button><button className={view === 'list' ? 'active' : ''} onClick={() => setView('list')} aria-label="List view"><List size={16} /></button><button className={view === 'kanban' ? 'active' : ''} onClick={() => setView('kanban')} aria-label="Kanban view"><LayoutGrid size={16} /></button></div>
    </section>

    {canEditTasks && selected.length > 0 ? <div className="bulk-bar"><strong>{selected.length} selected</strong><button onClick={bulkComplete}><Check size={15} />Complete</button><button onClick={() => { selected.forEach((id) => updateTask.mutate({ id, patch:{ archivedAt:new Date().toISOString() } })); setSelected([]) }}><Archive size={15} />Archive</button><select aria-label="Bulk update status" defaultValue="" onChange={(event) => { const status=event.target.value as TaskStatus; if(status) { selected.forEach((id) => updateTask.mutate({ id, patch:{ status } })); setSelected([]) } }}><option value="" disabled>Set status…</option>{Object.entries(statusLabels).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></div> : null}

    {createTask.isError ? <div className="task-error" role="alert">{getErrorMessage(createTask.error, 'Could not create task. Please try again.')}</div> : null}
    {updateTask.isError ? <div className="task-error" role="alert">{getErrorMessage(updateTask.error, 'Could not update task. Please try again.')}</div> : null}
    {isLoading ? <div className="task-loading"><span /><span /><span /></div> : isError ? <div className="task-error" role="alert"><strong>Couldn’t load tasks</strong><p>{getErrorMessage(error, 'Please try again.')}</p><button className="text-button" onClick={() => refetch()}>Retry</button></div> : items.length === 0 ? <div className="task-empty"><strong>No tasks found</strong><p>Try changing your filters or create a new task.</p></div> : view === 'kanban' ? <Kanban editable={canEditTasks} items={items} onUpdate={(id, patch) => updateTask.mutate({ id, patch })} onOpen={openDetails} /> : view === 'list' ? <TaskList editable={canEditTasks} items={items} selected={selected} onToggle={toggleSelected} onOpen={openDetails} /> : <TaskTable editable={canEditTasks} items={items} selected={selected} assignees={assignees} onToggle={toggleSelected} onUpdate={(id, patch) => updateTask.mutate({ id, patch })} onOpen={openDetails} />}

    {detailTask ? <aside className="task-detail-panel"><header><div><p className="eyebrow">Task details</p><h2>{detailTask.title}</h2></div><button type="button" className="icon-button" aria-label="Close task details" onClick={() => setDetailTask(null)}>×</button></header><p>{detailTask.description || 'No description added.'}</p><dl><div><dt>Workspace</dt><dd>{workspaces.find((workspace)=>workspace.id===detailTask.workspaceId)?.name??selectedWorkspace?.name??'Workspace'}</dd></div><div><dt>Status</dt><dd>{statusLabels[detailTask.status]}</dd></div><div><dt>Priority</dt><dd>{detailTask.priority}</dd></div><div><dt>Due</dt><dd>{detailTask.dueDate ? new Date(detailTask.dueDate).toLocaleString([], { timeZone:getConfiguredTimezone() }) : 'Unscheduled'}</dd></div><div><dt>Reminder</dt><dd>{detailTask.reminderAt ? new Date(detailTask.reminderAt).toLocaleString([], { timeZone:getConfiguredTimezone() }) : 'None'}</dd></div><div><dt>Category</dt><dd>{detailTask.category}</dd></div></dl>{canEditTasks ? <div className="task-detail-actions"><button className="primary-button" onClick={() => openEdit(detailTask)}>Edit task</button><button className="secondary-button" onClick={() => archiveTask(detailTask)}><Archive size={15} />Archive</button></div> : null}<TaskActivityPanel taskId={detailTask.id} canComment={canEditTasks} /></aside> : null}

    {!isError ? <footer className="task-pagination"><span>{data?.total ?? 0} tasks</span><div><button disabled={query.page === 1} onClick={() => setQuery((current) => ({ ...current, page: current.page - 1 }))} aria-label="Previous page"><ChevronLeft size={16} /></button><strong>{query.page} / {totalPages}</strong><button disabled={query.page >= totalPages} onClick={() => setQuery((current) => ({ ...current, page: current.page + 1 }))} aria-label="Next page"><ChevronRight size={16} /></button></div></footer> : null}

    {dialogOpen && canEditTasks ? <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setDialogOpen(false)}><form className="task-dialog" onSubmit={saveTask}><header><div><p className="eyebrow">{editingTask ? 'Edit task' : 'New task'}</p><h2>{editingTask ? 'Update task' : 'Create task'}</h2></div><button type="button" aria-label="Close task form" onClick={() => { setDialogOpen(false); setEditingTask(null) }}>×</button></header><div className="task-form-grid"><label className="field"><span>Title</span><input {...form.register('title')} required placeholder="What needs to be done?" />{form.formState.errors.title ? <small className="field-error">{form.formState.errors.title.message}</small> : null}</label><label className="field"><span>Description</span><textarea {...form.register('description')} placeholder="Add notes or context" /></label><label className="field"><span>Workspace</span><select value={formWorkspaceId||defaultTaskWorkspace?.id||''} onChange={(event)=>{form.setValue('workspaceId',event.target.value);form.setValue('assigneeId','')}}>{editableWorkspaces.map((workspace)=><option key={workspace.id} value={workspace.id}>{workspace.name}</option>)}</select></label><label className="field"><span>Status</span><select {...form.register('status')}><option value="todo">Pending</option><option value="in-progress">In progress</option><option value="review">Review</option><option value="completed">Completed</option></select></label><label className="field"><span>Priority</span><select {...form.register('priority')}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option></select></label><label className="field"><span>Assignee</span><select {...form.register('assigneeId')}><option value="">Unassigned</option>{formAssignees.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}</select></label><label className="field"><span>Due date</span><input {...form.register('dueDate')} type="datetime-local" /></label><label className="field"><span>Reminder</span><input {...form.register('reminderAt')} type="datetime-local" autoFocus={focusReminder} /></label><label className="field"><span>Category</span><input {...form.register('category')} /></label><label className="starred-field"><input {...form.register('starred')} type="checkbox" /><Star size={16} />Starred task</label></div>{createTask.isError || updateTask.isError ? <div className="task-error" role="alert">{getErrorMessage(createTask.error ?? updateTask.error, 'Could not save task. Please try again.')}</div> : null}<footer><button type="button" className="secondary-button" onClick={() => { createTask.reset(); updateTask.reset(); setDialogOpen(false); setEditingTask(null) }}>Cancel</button><button className="primary-button" disabled={createTask.isPending || updateTask.isPending}>{createTask.isPending || updateTask.isPending ? 'Saving...' : editingTask ? 'Save changes' : 'Create task'}</button></footer></form></div> : null}
  </div>
}

function TaskTable({ items, selected, assignees, editable, onToggle, onUpdate, onOpen }: { items: Task[]; selected: string[]; assignees:{id:string;name:string}[]; editable:boolean; onToggle: (id: string) => void; onUpdate: (id: string, patch: Partial<Task>) => void; onOpen:(task:Task)=>void }) {
  return <div className="task-management-table"><div className="tm-row tm-head"><span /><span>Task</span><span>Status</span><span>Priority</span><span>Assignee</span><span>Due date</span><span>Category</span><span /></div>{items.map((task) => <div className="tm-row" key={task.id}>{editable ? <button className={`row-checkbox ${selected.includes(task.id) ? 'checked' : ''}`} onClick={() => onToggle(task.id)} aria-label={`Select ${task.title}`}><Check size={12} /></button> : <span /> }<button className="task-title-button" onClick={() => onOpen(task)}>{task.title}</button>{editable ? <select aria-label={`Status for ${task.title}`} className={`inline-status ${task.status}`} value={task.status} onChange={(event) => onUpdate(task.id, { status: event.target.value as TaskStatus })}>{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select> : <span className={`status ${task.status}`}>{statusLabels[task.status]}</span>}{editable ? <select aria-label={`Priority for ${task.title}`} className={`inline-priority ${task.priority}`} value={task.priority} onChange={(event) => onUpdate(task.id, { priority: event.target.value as TaskPriority })}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option></select> : <span className={`priority ${task.priority}`}>{task.priority}</span>}{editable ? <select className="inline-assignee" aria-label={`Assignee for ${task.title}`} value={task.assigneeId ?? ''} onChange={(event) => onUpdate(task.id,{assigneeId:event.target.value})}><option value="">Unassigned</option>{assignees.map((member)=><option key={member.id} value={member.id}>{member.name}</option>)}</select> : <span className="assignee">{task.assignee||'Unassigned'}</span>}<span className="tm-date">{task.dueDate ? new Date(task.dueDate).toLocaleDateString([], { month: 'short', day: 'numeric', timeZone:getConfiguredTimezone() }) : '—'}</span><span className="tm-category">{task.category}</span>{editable ? <button className={`star-button ${task.starred ? 'starred' : ''}`} aria-label={`${task.starred ? 'Unstar' : 'Star'} ${task.title}`} onClick={() => onUpdate(task.id, { starred: !task.starred })}><Star size={16} fill={task.starred ? 'currentColor' : 'none'} /></button> : <span />}</div>)}</div>
}

function TaskList({ items, selected, editable, onToggle, onOpen }: { items: Task[]; selected: string[]; editable:boolean; onToggle: (id: string) => void; onOpen:(task:Task)=>void }) {
  return <div className="task-list-view">{items.map((task) => <article className="task-list-card" key={task.id}>{editable ? <button className={`row-checkbox ${selected.includes(task.id) ? 'checked' : ''}`} onClick={() => onToggle(task.id)} aria-label={`Select ${task.title}`}><Check size={12} /></button> : <span /> }<button className="task-title-button" onClick={() => onOpen(task)}><strong>{task.title}</strong><p>{task.category} · Due {task.dueDate ? new Date(task.dueDate).toLocaleDateString([], { month: 'short', day: 'numeric', timeZone:getConfiguredTimezone() }) : 'Unscheduled'}</p></button><span className={`status ${task.status}`}>{statusLabels[task.status]}</span><span className={`priority ${task.priority}`}>{task.priority}</span></article>)}</div>
}

function Kanban({ items, editable, onUpdate, onOpen }: { items: Task[]; editable:boolean; onUpdate: (id: string, patch: Partial<Task>) => void; onOpen:(task:Task)=>void }) {
  const columns: TaskStatus[] = ['todo', 'in-progress', 'review', 'completed']
  return <div className="kanban-board">{columns.map((status) => <section className="kanban-column" key={status}><header><strong>{statusLabels[status]}</strong><span>{items.filter((task) => task.status === status).length}</span></header><div>{items.filter((task) => task.status === status).map((task) => <article className="kanban-card" key={task.id}><button className="task-title-button" onClick={() => onOpen(task)}><strong>{task.title}</strong></button><p>{task.category}</p><footer><span className={`priority ${task.priority}`}>{task.priority}</span>{editable ? <button onClick={() => onUpdate(task.id, { status: status === 'completed' ? 'todo' : columns[columns.indexOf(status) + 1] })}>{status === 'completed' ? 'Restart' : 'Move'}</button> : null}</footer></article>)}</div></section>)}</div>
}

function TaskActivityPanel({ taskId,canComment }: { taskId:string; canComment:boolean }) {
  const [body,setBody] = useState('')
  const client = useQueryClient()
  const query = useQuery({ queryKey:['task-activity',taskId], queryFn:() => loadTaskActivity(taskId) })
  const comment = useMutation({ mutationFn:() => addTaskComment(taskId,body), onSuccess:() => { setBody(''); void client.invalidateQueries({ queryKey:['task-activity',taskId] }) } })
  const submit = (event:React.FormEvent) => { event.preventDefault(); if(body.trim()) comment.mutate() }
  return <section className="task-activity"><h3>Comments & activity</h3>{canComment ? <form onSubmit={submit}><textarea aria-label="Add a comment" value={body} onChange={(event) => setBody(event.target.value)} placeholder="Add a comment…" /><button className="primary-button" disabled={!body.trim() || comment.isPending}>{comment.isPending ? 'Posting…' : 'Post comment'}</button></form> : null}{comment.isError ? <p className="task-error" role="alert">{getErrorMessage(comment.error,'Could not post comment')}</p> : null}{query.isLoading ? <div className="task-loading"><span /></div> : query.isError ? <p className="task-error" role="alert">{getErrorMessage(query.error,'Could not load activity')}</p> : <div className="task-activity-list">{[...(query.data?.activity ?? []).map((item) => ({ id:`a-${item.id}`, text:activityLabel(item.action,item.details), created_at:item.created_at, kind:'activity' })), ...(query.data?.comments ?? []).map((item) => ({ id:`c-${item.id}`, text:item.body, created_at:item.created_at, kind:'comment' }))].sort((a,b) => b.created_at.localeCompare(a.created_at)).map((item) => <article key={item.id}><strong>{item.kind === 'comment' ? 'Comment' : 'Update'}</strong><p>{item.text}</p><small>{new Date(item.created_at).toLocaleString()}</small></article>)}{!query.data?.activity.length && !query.data?.comments.length ? <p className="task-activity-empty">No activity yet.</p> : null}</div>}</section>
}

function activityLabel(action:string,details:Record<string,unknown>) {
  if (action === 'created') return `Task created: ${String(details.title ?? '')}`
  const parts = Object.entries(details).map(([key,value]) => {
    if (key === 'archived') return value ? 'Task archived' : 'Task restored'
    if (value && typeof value === 'object' && 'to' in value) return `${key} changed to ${String(value.to)}`
    return `${key} updated`
  })
  return parts.join(' · ') || 'Task updated'
}
