import { useMemo, useState } from 'react'
import { CalendarClock, ChevronDown, Search, Star } from 'lucide-react'
import type { Task, TaskPriority } from '../../types/task'
import { useTasks, useUpdateTask } from '../tasks/hooks/useTasks'

export type TaskViewMode = 'important' | 'inbox' | 'upcoming'

const inboxTitle = 'Inbox'

export function TaskViewsPage({ mode }: { mode: TaskViewMode }) {
  const [search, setSearch] = useState('')
  const [priority, setPriority] = useState<'all' | TaskPriority>('all')
  const [sort, setSort] = useState<'due' | 'priority' | 'title'>('due')
  const query = { search, status: 'all' as const, priority, page: 1, pageSize: 100 }
  const { data, isLoading, isError, refetch } = useTasks(query)
  const updateTask = useUpdateTask()

  const tasks = useMemo(() => {
    let items = data?.items ?? []
    if (mode === 'important') items = items.filter((task) => task.starred || task.priority === 'high' || task.priority === 'critical')
    if (mode === 'inbox') items = items.filter((task) => !task.description)
    if (mode === 'upcoming') items = items.filter((task) => Boolean(task.dueDate))

    const rank: Record<TaskPriority, number> = { critical: 4, high: 3, medium: 2, low: 1 }
    return [...items].sort((a, b) => {
      if (sort === 'priority') return rank[b.priority] - rank[a.priority]
      if (sort === 'title') return a.title.localeCompare(b.title)
      return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()
    })
  }, [data, mode, sort])

  const schedule = (task: Task, date: string) => {
    updateTask.mutate({ id: task.id, patch: { dueDate: date } })
  }

  const title = mode === 'important' ? 'Important' : mode === 'inbox' ? inboxTitle : 'Upcoming'
  const subtitle = mode === 'important' ? 'Starred and high-priority work' : mode === 'inbox' ? 'Tasks waiting for a schedule' : 'Plan work ahead of time'

  if (isLoading) return <div className="task-view-loading"><span /><span /><span /></div>
  if (isError) return <div className="workspace-error"><strong>Couldn’t load tasks</strong><button className="text-button" onClick={() => refetch()}>Retry</button></div>

  const upcomingGroups = mode === 'upcoming' ? groupUpcoming(tasks) : null

  return <div className="task-view-page">
    <header className="task-view-heading"><div><p className="eyebrow">Workspace</p><h1>{title}</h1><p>{subtitle}</p></div>{mode === 'inbox' ? <span className="inbox-count">{tasks.length} unscheduled</span> : null}</header>

    <div className="task-view-toolbar"><label><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search tasks" /></label><select value={priority} onChange={(event) => setPriority(event.target.value as 'all' | TaskPriority)} aria-label="Filter priority"><option value="all">All priority</option><option value="critical">Critical</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></select><label className="sort-control"><span>Sort</span><select value={sort} onChange={(event) => setSort(event.target.value as 'due' | 'priority' | 'title')}><option value="due">Due date</option><option value="priority">Priority</option><option value="title">Title</option></select><ChevronDown size={14} /></label></div>

    {tasks.length === 0 ? <div className="task-empty task-view-empty"><strong>{mode === 'important' ? 'Nothing important right now' : mode === 'inbox' ? 'Your inbox is clear' : 'No upcoming tasks'}</strong><p>{mode === 'inbox' ? 'New unscheduled tasks will appear here.' : 'Adjust filters or add a new task.'}</p></div> : mode === 'upcoming' && upcomingGroups ? <div className="upcoming-groups">{Object.entries(upcomingGroups).map(([group, items]) => <section key={group}><header><strong>{group}</strong><span>{items.length}</span></header><div>{items.map((task) => <TaskViewRow key={task.id} task={task} mode={mode} onSchedule={schedule} onUpdate={(patch) => updateTask.mutate({ id: task.id, patch })} />)}</div></section>)}</div> : <div className="task-view-list">{tasks.map((task) => <TaskViewRow key={task.id} task={task} mode={mode} onSchedule={schedule} onUpdate={(patch) => updateTask.mutate({ id: task.id, patch })} />)}</div>}
  </div>
}

function TaskViewRow({ task, mode, onSchedule, onUpdate }: { task: Task; mode: TaskViewMode; onSchedule: (task: Task, date: string) => void; onUpdate: (patch: Partial<Task>) => void }) {
  return <article className="task-view-row"><button className="row-checkbox" onClick={() => onUpdate({ status: task.status === 'completed' ? 'todo' : 'completed' })}><span /></button><div className="task-view-copy"><strong>{task.title}</strong><p>{task.category} · {task.description || 'No description'}</p></div><span className={`priority ${task.priority}`}>{task.priority}</span><span className="task-view-date">{formatDue(task.dueDate)}</span>{mode === 'inbox' ? <button className="schedule-button" onClick={() => onSchedule(task, '2026-12-06T09:00:00')}><CalendarClock size={15} />Tomorrow</button> : <button className={`star-button ${task.starred ? 'starred' : ''}`} onClick={() => onUpdate({ starred: !task.starred })}><Star size={16} fill={task.starred ? 'currentColor' : 'none'} /></button>}</article>
}

function formatDue(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Unscheduled'
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' })
}

function groupUpcoming(tasks: Task[]) {
  const groups: Record<string, Task[]> = { Tomorrow: [], 'This week': [], 'Next week': [], Later: [] }
  tasks.forEach((task) => {
    const day = new Date(task.dueDate).getDate()
    if (day === 6) groups.Tomorrow.push(task)
    else if (day <= 11) groups['This week'].push(task)
    else if (day <= 18) groups['Next week'].push(task)
    else groups.Later.push(task)
  })
  return Object.fromEntries(Object.entries(groups).filter(([, items]) => items.length > 0))
}
