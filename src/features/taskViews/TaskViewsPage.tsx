import { useState } from 'react'
import { CalendarClock, ChevronDown, ChevronLeft, ChevronRight, Search, Star } from 'lucide-react'
import type { Task, TaskPriority } from '../../types/task'
import { useTasks, useUpdateTask } from '../tasks/hooks/useTasks'
import { getConfiguredTimezone, toZonedIso, zonedDateKey } from '../../lib/timezone'
import { useWorkspaces } from '../workspaces/hooks/useWorkspaces'
import { useAuth } from '../../hooks/useAuth'

export type TaskViewMode = 'important' | 'inbox' | 'upcoming' | 'today'

const inboxTitle = 'Inbox'

export function TaskViewsPage({ mode }: { mode: TaskViewMode }) {
  const [search, setSearch] = useState('')
  const [priority, setPriority] = useState<'all' | TaskPriority>('all')
  const [sort, setSort] = useState<'due' | 'priority' | 'title'>('due')
  const [page, setPage] = useState(1)
  const { user } = useAuth()
  const { data:workspaces=[] } = useWorkspaces()
  const selectedWorkspace=workspaces.find((item)=>item.id===localStorage.getItem('taskflow-workspace'))??workspaces.find((item)=>item.type==='Personal')??workspaces[0]
  const currentRole=selectedWorkspace?.members.find((member)=>member.id===user?.id)?.role??'Viewer'
  const canEditTasks=currentRole!=='Viewer'
  const query = { search, status: 'all' as const, priority, page, pageSize: 8, sortBy:sort==='priority'?'priority' as const:sort==='title'?'title' as const:'due_date' as const, scope:mode }
  const { data, isLoading, isError, refetch } = useTasks(query)
  const updateTask = useUpdateTask()
  const tasks = data?.items ?? []
  const totalPages=Math.max(1,Math.ceil((data?.total??0)/query.pageSize))

  const schedule = (task: Task, date: string) => {
    updateTask.mutate({ id: task.id, patch: { dueDate: date } })
  }

  const title = mode === 'important' ? 'Important' : mode === 'inbox' ? inboxTitle : mode === 'today' ? 'Today' : 'Upcoming'
  const subtitle = mode === 'important' ? 'Starred and high-priority work' : mode === 'inbox' ? 'Tasks waiting for a schedule' : mode === 'today' ? 'Work due today' : 'Plan work ahead of time'

  if (isLoading) return <div className="task-view-loading"><span /><span /><span /></div>
  if (isError) return <div className="workspace-error"><strong>Couldn’t load tasks</strong><button className="text-button" onClick={() => refetch()}>Retry</button></div>

  const upcomingGroups = mode === 'upcoming' ? groupUpcoming(tasks) : null

  return <div className="task-view-page">
    <header className="task-view-heading"><div><p className="eyebrow">Workspace</p><h1>{title}</h1><p>{subtitle}</p></div>{mode === 'inbox' ? <span className="inbox-count">{data?.total ?? 0} unscheduled</span> : null}</header>

    <div className="task-view-toolbar"><label><Search size={16} /><input value={search} onChange={(event) => { setPage(1); setSearch(event.target.value) }} placeholder="Search tasks" /></label><select value={priority} onChange={(event) => { setPage(1); setPriority(event.target.value as 'all' | TaskPriority) }} aria-label="Filter priority"><option value="all">All priority</option><option value="critical">Critical</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></select><label className="sort-control"><span>Sort</span><select value={sort} onChange={(event) => { setPage(1); setSort(event.target.value as 'due' | 'priority' | 'title') }}><option value="due">Due date</option><option value="priority">Priority</option><option value="title">Title</option></select><ChevronDown size={14} /></label></div>

    {tasks.length === 0 ? <div className="task-empty task-view-empty"><strong>{mode === 'important' ? 'Nothing important right now' : mode === 'inbox' ? 'Your inbox is clear' : mode === 'today' ? 'Nothing due today' : 'No upcoming tasks'}</strong><p>{mode === 'inbox' ? 'New unscheduled tasks will appear here.' : mode === 'today' ? 'Tasks scheduled for today will appear here.' : 'Adjust filters or add a new task.'}</p></div> : mode === 'upcoming' && upcomingGroups ? <div className="upcoming-groups">{Object.entries(upcomingGroups).map(([group, items]) => <section key={group}><header><strong>{group}</strong><span>{items.length}</span></header><div>{items.map((task) => <TaskViewRow key={task.id} task={task} mode={mode} editable={canEditTasks} onSchedule={schedule} onUpdate={(patch) => updateTask.mutate({ id: task.id, patch })} />)}</div></section>)}</div> : <div className="task-view-list">{tasks.map((task) => <TaskViewRow key={task.id} task={task} mode={mode} editable={canEditTasks} onSchedule={schedule} onUpdate={(patch) => updateTask.mutate({ id: task.id, patch })} />)}</div>}
    {(data?.total ?? 0) > 0 ? <footer className="task-pagination"><span>{data?.total ?? 0} tasks</span><div><button disabled={page<=1} onClick={() => setPage((current)=>current-1)} aria-label="Previous page"><ChevronLeft size={16} /></button><strong>{page} / {totalPages}</strong><button disabled={page>=totalPages} onClick={() => setPage((current)=>current+1)} aria-label="Next page"><ChevronRight size={16} /></button></div></footer> : null}
  </div>
}

function TaskViewRow({ task, mode, editable, onSchedule, onUpdate }: { task: Task; mode: TaskViewMode; editable:boolean; onSchedule: (task: Task, date: string) => void; onUpdate: (patch: Partial<Task>) => void }) {
  return <article className="task-view-row">{editable ? <button className="row-checkbox" aria-label={`Complete ${task.title}`} onClick={() => onUpdate({ status: task.status === 'completed' ? 'todo' : 'completed' })}><span /></button> : <span /> }<div className="task-view-copy"><strong>{task.title}</strong><p>{task.category} · {task.description || 'No description'}</p></div><span className={`priority ${task.priority}`}>{task.priority}</span><span className="task-view-date">{formatDue(task.dueDate)}</span>{mode === 'inbox' ? editable ? <button className="schedule-button" onClick={() => onSchedule(task, tomorrowAtNine())}><CalendarClock size={15} />Tomorrow</button> : <span /> : mode === 'upcoming' ? editable ? <label className="schedule-date-control"><CalendarClock size={14} /><input aria-label={`Reschedule ${task.title}`} type="date" value={task.dueDate ? zonedDateKey(task.dueDate) : ''} onChange={(event) => { if(event.target.value) onSchedule(task,toZonedIso(`${event.target.value}T09:00`,getConfiguredTimezone()) ?? task.dueDate) }} /></label> : <span /> : mode !== 'today' && editable ? <button className={`star-button ${task.starred ? 'starred' : ''}`} aria-label={`${task.starred ? 'Unstar' : 'Star'} ${task.title}`} onClick={() => onUpdate({ starred: !task.starred })}><Star size={16} fill={task.starred ? 'currentColor' : 'none'} /></button> : <span />}</article>
}

function formatDue(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Unscheduled'
  return date.toLocaleDateString([], { month: 'short', day: 'numeric', timeZone:getConfiguredTimezone() })
}

function tomorrowAtNine() {
  const timezone=getConfiguredTimezone()
  const tomorrow=new Date(`${zonedDateKey(new Date(),timezone)}T00:00:00Z`)
  tomorrow.setUTCDate(tomorrow.getUTCDate()+1)
  return toZonedIso(`${tomorrow.toISOString().slice(0,10)}T09:00`,timezone) ?? new Date().toISOString()
}

function groupUpcoming(tasks: Task[]) {
  const groups: Record<string, Task[]> = { Tomorrow: [], 'This week': [], 'Next week': [], Later: [] }
  const today = zonedDateKey(new Date())
  tasks.forEach((task) => {
    const days = Math.round((Date.parse(`${zonedDateKey(task.dueDate)}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000)
    if (days === 1) groups.Tomorrow.push(task)
    else if (days <= 7) groups['This week'].push(task)
    else if (days <= 14) groups['Next week'].push(task)
    else groups.Later.push(task)
  })
  return Object.fromEntries(Object.entries(groups).filter(([, items]) => items.length > 0))
}
