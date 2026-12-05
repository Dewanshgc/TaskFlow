import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Check, ChevronLeft, ChevronRight, LayoutGrid, List, Plus, Search, Star, Table2 } from 'lucide-react'
import type { Task, TaskPriority, TaskStatus } from '../../types/task'
import { useCreateTask, useTasks, useUpdateTask } from './hooks/useTasks'
import type { TaskQuery } from './services/taskService'
import { taskSchema, type TaskFormValues } from './taskSchema'

const statusLabels: Record<TaskStatus, string> = { todo: 'Pending', 'in-progress': 'In progress', review: 'Review', completed: 'Completed' }

export function TaskManagementPage() {
  const [query, setQuery] = useState<TaskQuery>({ search: '', status: 'all', priority: 'all', page: 1, pageSize: 8 })
  const [view, setView] = useState<'table' | 'list' | 'kanban'>('table')
  const [selected, setSelected] = useState<string[]>([])
  const [dialogOpen, setDialogOpen] = useState(false)
  const form = useForm<TaskFormValues>({
    resolver: zodResolver(taskSchema),
    defaultValues: { title: '', description: '', status: 'todo', priority: 'medium', dueDate: '', category: 'General', starred: false },
  })
  const { data, isLoading, isError, refetch } = useTasks(query)
  const createTask = useCreateTask()
  const updateTask = useUpdateTask()
  const items = data?.items ?? []
  const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / query.pageSize))

  const toggleSelected = (id: string) => setSelected((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id])

  const create = form.handleSubmit((values) => {
    createTask.mutate({
      title: values.title,
      description: values.description,
      status: values.status,
      priority: values.priority,
      assignee: '',
      dueDate: values.dueDate,
      category: values.category,
      starred: values.starred,
    }, {
      onSuccess: () => {
        form.reset()
        createTask.reset()
        setDialogOpen(false)
      },
    })
  })

  const bulkComplete = () => {
    selected.forEach((id) => updateTask.mutate({ id, patch: { status: 'completed' } }))
    setSelected([])
  }

  return <div className="tasks-page">
    <header className="tasks-heading"><div><p className="eyebrow">Workspace</p><h1>My Tasks</h1></div><button className="primary-button" onClick={() => setDialogOpen(true)}><Plus size={18} />Add task</button></header>

    <section className="task-toolbar">
      <label className="task-search"><Search size={17} /><input value={query.search} onChange={(event) => setQuery((current) => ({ ...current, search: event.target.value, page: 1 }))} placeholder="Search tasks" /></label>
      <select aria-label="Filter status" value={query.status} onChange={(event) => setQuery((current) => ({ ...current, status: event.target.value as TaskQuery['status'], page: 1 }))}><option value="all">All status</option><option value="todo">Pending</option><option value="in-progress">In progress</option><option value="review">Review</option><option value="completed">Completed</option></select>
      <select aria-label="Filter priority" value={query.priority} onChange={(event) => setQuery((current) => ({ ...current, priority: event.target.value as TaskQuery['priority'], page: 1 }))}><option value="all">All priority</option><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option></select>
      <div className="view-switcher"><button className={view === 'table' ? 'active' : ''} onClick={() => setView('table')} aria-label="Table view"><Table2 size={16} /></button><button className={view === 'list' ? 'active' : ''} onClick={() => setView('list')} aria-label="List view"><List size={16} /></button><button className={view === 'kanban' ? 'active' : ''} onClick={() => setView('kanban')} aria-label="Kanban view"><LayoutGrid size={16} /></button></div>
    </section>

    {selected.length > 0 ? <div className="bulk-bar"><strong>{selected.length} selected</strong><button onClick={bulkComplete}><Check size={15} />Complete</button></div> : null}

    {isLoading ? <div className="task-loading"><span /><span /><span /></div> : isError ? <div className="task-error"><strong>Couldn’t load tasks</strong><button className="text-button" onClick={() => refetch()}>Retry</button></div> : items.length === 0 ? <div className="task-empty"><strong>No tasks found</strong><p>Try changing your filters or create a new task.</p></div> : view === 'kanban' ? <Kanban items={items} onUpdate={(id, patch) => updateTask.mutate({ id, patch })} /> : view === 'list' ? <TaskList items={items} selected={selected} onToggle={toggleSelected} /> : <TaskTable items={items} selected={selected} onToggle={toggleSelected} onUpdate={(id, patch) => updateTask.mutate({ id, patch })} />}

    <footer className="task-pagination"><span>{data?.total ?? 0} tasks</span><div><button disabled={query.page === 1} onClick={() => setQuery((current) => ({ ...current, page: current.page - 1 }))} aria-label="Previous page"><ChevronLeft size={16} /></button><strong>{query.page} / {totalPages}</strong><button disabled={query.page >= totalPages} onClick={() => setQuery((current) => ({ ...current, page: current.page + 1 }))} aria-label="Next page"><ChevronRight size={16} /></button></div></footer>

    {dialogOpen ? <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setDialogOpen(false)}><form className="task-dialog" onSubmit={create}><header><div><p className="eyebrow">New task</p><h2>Create task</h2></div><button type="button" onClick={() => setDialogOpen(false)}>×</button></header><div className="task-form-grid"><label className="field"><span>Title</span><input name="title" required placeholder="What needs to be done?" /></label><label className="field"><span>Description</span><textarea name="description" placeholder="Add notes or context" /></label><label className="field"><span>Status</span><select name="status"><option value="todo">Pending</option><option value="in-progress">In progress</option><option value="review">Review</option><option value="completed">Completed</option></select></label><label className="field"><span>Priority</span><select name="priority"><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option></select></label><label className="field"><span>Assignee</span><input name="assignee" defaultValue="AK" /></label><label className="field"><span>Due date</span><input name="dueDate" type="datetime-local" /></label><label className="field"><span>Category</span><input name="category" defaultValue="General" /></label><label className="starred-field"><input name="starred" type="checkbox" /><Star size={16} />Starred task</label></div><footer><button type="button" className="secondary-button" onClick={() => setDialogOpen(false)}>Cancel</button><button className="primary-button" disabled={createTask.isPending}>{createTask.isPending ? 'Creating...' : 'Create task'}</button></footer></form></div> : null}
  </div>
}

function TaskTable({ items, selected, onToggle, onUpdate }: { items: Task[]; selected: string[]; onToggle: (id: string) => void; onUpdate: (id: string, patch: Partial<Task>) => void }) {
  return <div className="task-management-table"><div className="tm-row tm-head"><span /><span>Task</span><span>Status</span><span>Priority</span><span>Assignee</span><span>Due date</span><span>Category</span><span /></div>{items.map((task) => <div className="tm-row" key={task.id}><button className={`row-checkbox ${selected.includes(task.id) ? 'checked' : ''}`} onClick={() => onToggle(task.id)}><Check size={12} /></button><strong>{task.title}</strong><select className={`inline-status ${task.status}`} value={task.status} onChange={(event) => onUpdate(task.id, { status: event.target.value as TaskStatus })}>{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select><select className={`inline-priority ${task.priority}`} value={task.priority} onChange={(event) => onUpdate(task.id, { priority: event.target.value as TaskPriority })}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option></select><span className="assignee">{task.assignee}</span><span className="tm-date">{new Date(task.dueDate).toLocaleDateString([], { month: 'short', day: 'numeric' })}</span><span className="tm-category">{task.category}</span><button className={`star-button ${task.starred ? 'starred' : ''}`} onClick={() => onUpdate(task.id, { starred: !task.starred })}><Star size={16} fill={task.starred ? 'currentColor' : 'none'} /></button></div>)}</div>
}

function TaskList({ items, selected, onToggle }: { items: Task[]; selected: string[]; onToggle: (id: string) => void }) {
  return <div className="task-list-view">{items.map((task) => <article className="task-list-card" key={task.id}><button className={`row-checkbox ${selected.includes(task.id) ? 'checked' : ''}`} onClick={() => onToggle(task.id)}><Check size={12} /></button><div><strong>{task.title}</strong><p>{task.category} · Due {new Date(task.dueDate).toLocaleDateString([], { month: 'short', day: 'numeric' })}</p></div><span className={`status ${task.status}`}>{statusLabels[task.status]}</span><span className={`priority ${task.priority}`}>{task.priority}</span></article>)}</div>
}

function Kanban({ items, onUpdate }: { items: Task[]; onUpdate: (id: string, patch: Partial<Task>) => void }) {
  const columns: TaskStatus[] = ['todo', 'in-progress', 'review', 'completed']
  return <div className="kanban-board">{columns.map((status) => <section className="kanban-column" key={status}><header><strong>{statusLabels[status]}</strong><span>{items.filter((task) => task.status === status).length}</span></header><div>{items.filter((task) => task.status === status).map((task) => <article className="kanban-card" key={task.id}><strong>{task.title}</strong><p>{task.category}</p><footer><span className={`priority ${task.priority}`}>{task.priority}</span><button onClick={() => onUpdate(task.id, { status: status === 'completed' ? 'todo' : columns[columns.indexOf(status) + 1] })}>{status === 'completed' ? 'Restart' : 'Move'}</button></footer></article>)}</div></section>)}</div>
}
