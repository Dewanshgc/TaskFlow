import { AlarmClock, CalendarPlus, Check, CircleAlert, CircleCheck, Clock3, Plus, Sparkles, Star, Target, TrendingUp } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useDashboard } from './hooks/useDashboard'
import { useUpdateTask } from '../tasks/hooks/useTasks'
import { useAuth } from '../../hooks/useAuth'
import { useState } from 'react'
import { getConfiguredTimezone } from '../../lib/timezone'
import { useWorkspaces } from '../workspaces/hooks/useWorkspaces'

const stats = [
  { label:'Total tasks', key:'total' as const, icon:Target, tone:'violet' },
  { label:'Completed', key:'completed' as const, icon:CircleCheck, tone:'success' },
  { label:'In progress', key:'inProgress' as const, icon:TrendingUp, tone:'blue' },
  { label:'Pending', key:'pending' as const, icon:Clock3, tone:'warning' },
  { label:'Overdue', key:'overdue' as const, icon:CircleAlert, tone:'danger' },
  { label:'Critical', key:'critical' as const, icon:CircleAlert, tone:'danger' },
]

export function Dashboard() {
  const [now] = useState(() => new Date())
  const timezone = getConfiguredTimezone()
  const { data, isLoading, isError, refetch } = useDashboard()
  const updateTask = useUpdateTask()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { data:workspaces=[] } = useWorkspaces()
  const activeWorkspace=workspaces.find((workspace)=>workspace.id===localStorage.getItem('taskflow-workspace'))??workspaces.find((workspace)=>workspace.type==='Personal')??workspaces[0]
  const currentRole=activeWorkspace?.members.find((member)=>member.id===user?.id)?.role
  const canEditTasks=Boolean(currentRole&&currentRole!=='Viewer')
  if (isLoading) return <div className="dashboard-loading" aria-label="Loading dashboard"><div className="skeleton-heading" /><div className="skeleton-stats">{[1,2,3,4].map((item) => <div key={item} />)}</div><div className="skeleton-content" /></div>
  if (isError || !data) return <div className="dashboard-error"><strong>Couldn’t load your dashboard</strong><p>Please try again.</p><button className="primary-button" onClick={() => refetch()}>Retry</button></div>

  const hour = Number(new Intl.DateTimeFormat('en-US',{ timeZone:timezone,hour:'numeric',hourCycle:'h23' }).format(now))
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  const name = data.displayName?.split(' ')[0] || user?.email?.split('@')[0] || ''
  const maxPriority = Math.max(1, ...Object.values(data.priorities))

  return <div className="dashboard">
    <section className="page-heading dashboard-hero"><div><p className="eyebrow">{now.toLocaleDateString([], { weekday:'long', month:'long', day:'numeric', timeZone:timezone })}</p><h1>{greeting}{name ? `, ${name}` : ''}</h1><p>Plan your day and track your progress.</p></div>{canEditTasks ? <button className="primary-button" onClick={() => navigate('/tasks?create=1')}><Plus size={18} />Add task</button> : null}</section>
    <section className="stats-grid" aria-label="Task summary">{stats.map((item) => <article className="stat-card" key={item.key}><div className={`stat-icon ${item.tone}`}><item.icon size={19} /></div><div className="stat-main"><span>{item.label}</span><strong>{data.summary[item.key]}</strong></div></article>)}</section>

    <section className="dashboard-grid">
      <article className="card agenda-card"><div className="card-header"><div><p className="eyebrow">{now.toLocaleDateString([], { month:'short', day:'numeric', timeZone:timezone })}</p><h2>Today’s agenda</h2></div><Link className="text-button" to="/calendar">View calendar</Link></div><div className="agenda-list">{data.agenda.length === 0 ? <div className="dashboard-empty"><strong>Your day is open</strong><p>Tasks due today and calendar events will appear here.</p></div> : data.agenda.map((item) => <div className="agenda-item" key={`${item.taskId ? 'task' : 'event'}-${item.id}`}><span className="agenda-time">{item.time}</span><span className="agenda-line" /><span className="agenda-copy"><strong>{item.title}</strong><small>{item.detail}</small></span></div>)}</div></article>
      <article className="card productivity-card"><div className="card-header"><div><p className="eyebrow">Current workspace</p><h2>Task status</h2></div><Link className="text-button" to="/tasks">View tasks</Link></div><div className="dashboard-status-bars">{[['Completed',data.summary.completed],['In progress',data.summary.inProgress],['Review',data.summary.review ?? 0],['Pending',data.summary.pending]].map(([label,count]) => { const total=Math.max(1,data.summary.total); const percent=Math.round(Number(count)/total*100); return <div className="dashboard-status-row" key={label}><div><span>{label}</span><strong>{count} · {percent}%</strong></div><span className="dashboard-status-track"><i style={{ width:`${percent}%` }} /></span></div> })}</div><div className="chart-footer"><span><strong>{data.summary.total}</strong> total tasks</span><span>{data.summary.overdue} overdue</span></div><div className="weekly-completion"><div className="weekly-completion-heading"><h3>Weekly completion</h3><span>Last 7 days</span></div><div className="weekly-completion-chart" role="img" aria-label={`Tasks completed over the last 7 days: ${data.weeklyCompletions.map((point) => `${point.day} ${point.count}`).join(', ')}`}>{data.weeklyCompletions.map((point) => { const max=Math.max(1,...data.weeklyCompletions.map((item) => item.count)); return <div className="weekly-completion-column" key={point.date} title={`${point.date}: ${point.count} completed`}><strong>{point.count}</strong><span className="weekly-completion-track"><i style={{ height:`${point.count ? Math.max(8,point.count/max*100) : 0}%` }} /></span><small>{point.day}</small></div> })}</div></div></article>
      <article className="card priority-card"><div className="card-header"><h2>Priority distribution</h2></div><div className="dashboard-priority-list">{(['critical','high','medium','low'] as const).map((priority) => <div className="dashboard-priority-row" key={priority}><span><i className={priority} />{priority[0].toUpperCase()+priority.slice(1)}</span><span className="dashboard-priority-track"><i style={{ width:`${Math.max(0, data.priorities[priority]/maxPriority*100)}%` }} /></span><strong>{data.priorities[priority]}</strong></div>)}</div></article>
    </section>

    <section className="card task-card-section"><div className="card-header"><div><p className="eyebrow">Due today</p><h2>Today’s tasks</h2></div><Link className="text-button" to="/today">View all</Link></div><div className="task-table"><div className="task-row task-head"><span>Task</span><span>Status</span><span>Priority</span><span>Assignee</span><span>Due</span><span /></div>{data.tasks.length === 0 ? <div className="dashboard-empty"><strong>No tasks due today</strong><p>Add a due date to bring a task into today’s list.</p></div> : data.tasks.map((task) => <div className="task-row" key={task.id}><span className="task-title">{canEditTasks ? <button className="check-control" aria-label={`Complete ${task.title}`} onClick={() => updateTask.mutate({ id:task.id, patch:{ status:'completed' } })}><Check size={13} /></button> : null}<strong>{task.title}</strong></span><span><span className={`status ${task.status}`}>{task.status === 'in-progress' ? 'In progress' : task.status === 'todo' ? 'Pending' : task.status}</span></span><span><span className={`priority ${task.priority}`}>{task.priority}</span></span><span className="assignee">{task.assignee}</span><span className="due-cell">{new Date(task.dueDate).toLocaleTimeString([], { hour:'numeric', minute:'2-digit', timeZone:timezone })}</span>{canEditTasks ? <button className={`star-button ${task.starred ? 'starred' : ''}`} aria-label={`${task.starred ? 'Unstar' : 'Star'} ${task.title}`} onClick={() => updateTask.mutate({ id:task.id, patch:{ starred:!task.starred } })}><Star size={17} fill={task.starred ? 'currentColor' : 'none'} /></button> : null}</div>)}</div></section>
    <div className="quick-actions">{canEditTasks ? <><button onClick={() => navigate('/tasks?create=1')}><Plus size={17} />Add task</button><button onClick={() => navigate('/tasks?create=1&reminder=1')}><AlarmClock size={17} />Add reminder</button></> : null}{canEditTasks ? <button onClick={() => navigate('/calendar?create=1')}><CalendarPlus size={17} />Add event</button> : null}<button onClick={() => navigate('/assistant')}><Sparkles size={17} />Ask AI</button></div>
  </div>
}
