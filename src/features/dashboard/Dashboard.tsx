import { CalendarPlus, Check, ChevronDown, CircleCheck, Clock3, Plus, Sparkles, Star, Target, TrendingUp } from 'lucide-react'
import { useDashboard } from './hooks/useDashboard'

const statDefinitions = [
	{ label: 'Total tasks', key: 'total', detail: 'Current workspace', icon: Target, tone: 'violet' },
	{ label: 'Completed', key: 'completed', detail: 'Finished work', icon: CircleCheck, tone: 'success' },
	{ label: 'In progress', key: 'inProgress', detail: 'Active tasks', icon: TrendingUp, tone: 'blue' },
	{ label: 'Pending', key: 'pending', detail: 'Ready to start', icon: Clock3, tone: 'warning' },
] as const

export function Dashboard() {
	const { data, isLoading, isError, refetch } = useDashboard()

	if (isLoading) {
		return (
			<div className="dashboard-loading" aria-label="Loading dashboard">
				<div className="skeleton-heading" />
				<div className="skeleton-stats">
					{[1, 2, 3, 4].map((item) => (
						<div key={item} />
					))}
				</div>
				<div className="skeleton-content" />
			</div>
		)
	}

	if (isError) {
		return (
			<div className="dashboard-error">
				<strong>Couldn’t load your dashboard</strong>
				<p>Please try again.</p>
				<button className="primary-button" onClick={() => refetch()}>
					Retry
				</button>
			</div>
		)
	}

	const summary = data!.summary
	const tasks = data?.tasks ?? []

	return (
		<div className="dashboard">
			<section className="page-heading">
				<div>
					<p className="eyebrow">Saturday, December 5</p>
					<h1>Good morning</h1>
					<p>Let's make today productive.</p>
				</div>
				<button className="primary-button" onClick={() => window.location.assign('/tasks')}>
					<Plus size={18} />
					Add task
				</button>
			</section>

			<section className="stats-grid" aria-label="Task summary">
				{statDefinitions.map((stat) => (
					<article className="stat-card" key={stat.label}>
						<div className={`stat-icon ${stat.tone}`}>
							<stat.icon size={19} />
						</div>
						<div className="stat-main">
							<span>{stat.label}</span>
							<strong>{summary[stat.key]}</strong>
						</div>
						<small>{stat.detail}</small>
					</article>
				))}
			</section>

			<section className="dashboard-grid">
				<article className="card agenda-card">
					<div className="card-header">
						<div>
							<p className="eyebrow">Saturday, Dec 5</p>
							<h2>Today's agenda</h2>
						</div>
						<button className="text-button" onClick={() => window.location.assign('/calendar')}>View calendar</button>
					</div>
					<div className="agenda-list">
						<button className="agenda-item">
							<span className="agenda-time">09:00</span>
							<span className="agenda-line" />
							<span className="agenda-copy">
								<strong>Weekly planning</strong>
								<small>Focus · 45 min</small>
							</span>
						</button>
						<button className="agenda-item">
							<span className="agenda-time">10:30</span>
							<span className="agenda-line lavender" />
							<span className="agenda-copy">
								<strong>Review quarterly roadmap</strong>
								<small>Task · High priority</small>
							</span>
						</button>
						<button className="agenda-item">
							<span className="agenda-time">14:30</span>
							<span className="agenda-line" />
							<span className="agenda-copy">
								<strong>Interview: Senior Designer</strong>
								<small>Meeting · Google Meet</small>
							</span>
						</button>
					</div>
				</article>

				<article className="card productivity-card">
					<div className="card-header">
						<div>
							<p className="eyebrow">Last 7 days</p>
							<h2>Productivity</h2>
						</div>
						<button className="period-button">
							This week <ChevronDown size={14} />
						</button>
					</div>
					<div className="chart" aria-label="Weekly completion chart">
						{[42, 68, 51, 78, 64, 88, 72].map((height, index) => (
							<div className="bar-column" key={index}>
								<div className="bar-track">
									<span style={{ height: `${height}%` }} />
								</div>
								<small>{['M', 'T', 'W', 'T', 'F', 'S', 'S'][index]}</small>
							</div>
						))}
					</div>
					<div className="chart-footer">
						<span>
							<strong>24</strong> completed
						</span>
						<span className="positive">
							+18% <small>vs last week</small>
						</span>
					</div>
				</article>

				<article className="card priority-card">
					<div className="card-header">
						<h2>Priority distribution</h2>
					</div>
					<div className="distribution">
						<div className="donut">
							<span>
								<strong>48</strong>
								<small>tasks</small>
							</span>
						</div>
						<div className="legend">
							<span>
								<i className="critical" />
								Critical <strong>6</strong>
							</span>
							<span>
								<i className="high" />
								High <strong>14</strong>
							</span>
							<span>
								<i className="medium" />
								Medium <strong>18</strong>
							</span>
							<span>
								<i className="low" />
								Low <strong>10</strong>
							</span>
						</div>
					</div>
				</article>
			</section>

			<section className="card task-card-section">
				<div className="card-header">
					<div>
						<p className="eyebrow">December 5</p>
						<h2>Today's tasks</h2>
					</div>
					<button className="text-button">View all</button>
				</div>
				<div className="task-table">
					<div className="task-row task-head">
						<span>Task</span>
						<span>Status</span>
						<span>Priority</span>
						<span>Assignee</span>
						<span>Due</span>
						<span />
					</div>
					{tasks.length === 0 ? (
						<div className="dashboard-empty"><strong>No tasks due today</strong><p>Enjoy the open space or add a new task.</p></div>
					) : tasks.map((task) => (
						<div className="task-row" key={task.id}>
							<span className="task-title">
								<button className="check-control" aria-label={`Complete ${task.title}`}><Check size={13} /></button>
								<strong>{task.title}</strong>
							</span>
							<span><span className={`status ${task.status}`}>{task.status === 'in-progress' ? 'In progress' : task.status === 'todo' ? 'Pending' : task.status}</span></span>
							<span><span className={`priority ${task.priority}`}>{task.priority}</span></span>
							<span className="assignee">{task.assignee}</span>
							<span className="due-cell">Today, {new Date(task.dueDate).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span>
							<button className={`star-button ${task.starred ? 'starred' : ''}`} aria-label="Star task"><Star size={17} fill={task.starred ? 'currentColor' : 'none'} /></button>
						</div>
					))}
				</div>
			</section>

			<div className="quick-actions">
				<button>
					<Plus size={17} />
					Add task
				</button>
				<button>
					<CalendarPlus size={17} />
					Add event
				</button>
				<button>
					<Clock3 size={17} />
					Add reminder
				</button>
				<button>
					<Sparkles size={17} />
					Ask AI
				</button>
			</div>
		</div>
	)
}
