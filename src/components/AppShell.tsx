import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { BarChart3, CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, CircleAlert, CircleCheck, Inbox, LayoutGrid, ListTodo, Menu, MessageCircleMore, Plus, Search, Settings, Star, Compass, UsersRound, X } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ThemeSelect } from './ThemeSelect'
import { useWorkspaces } from '../features/workspaces/hooks/useWorkspaces'
import { supabase } from '../lib/supabase'

const navItems = [
  { label: 'Overview', icon: LayoutGrid, path: '/overview' }, { label: 'My Tasks', icon: ListTodo, path: '/tasks' },
  { label: 'Today', icon: CircleCheck, path: '/today' }, { label: 'Upcoming', icon: CalendarDays, path: '/upcoming' },
  { label: 'Calendar', icon: CalendarDays, path: '/calendar' }, { label: 'Important', icon: Star, path: '/important' },
  { label: 'Inbox', icon: Inbox, path: '/inbox' }, { label: 'Completed', icon: CheckCircle2, path: '/completed' },
]
const bottomItems = [
  { label: 'Workspaces', icon: UsersRound, path: '/workspaces' }, { label: 'AI Assistant', icon: MessageCircleMore, path: '/assistant' }, { label: 'Settings', icon: Settings, path: '/settings' },
]

export function AppShell({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const menuButton = useRef<HTMLButtonElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const [workspaceOpen, setWorkspaceOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [activeWorkspace, setActiveWorkspace] = useState(localStorage.getItem('taskflow-workspace') ?? '')
  const [unreadCount, setUnreadCount] = useState(0)
  const [profile, setProfile] = useState<{ email: string; name: string } | null>(null)
  const navigate = useNavigate()
  const location = useLocation()
  const { data: workspaces = [] } = useWorkspaces()

  useEffect(() => {
    if (!mobileOpen) return

    const trigger = menuButton.current
    closeButton.current?.focus()
    const desktop = window.matchMedia('(min-width: 1024px)')
    const closeOnDesktop = () => {
      if (desktop.matches) setMobileOpen(false)
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false)
    }
    desktop.addEventListener('change', closeOnDesktop)
    window.addEventListener('keydown', closeOnEscape)
    return () => {
      desktop.removeEventListener('change', closeOnDesktop)
      window.removeEventListener('keydown', closeOnEscape)
      trigger?.focus()
    }
  }, [mobileOpen])

  useEffect(() => {
    if (!supabase) return
    void (async () => {
      const { data: auth } = await supabase.auth.getUser()
      if (!auth.user) return
      const { data } = await supabase.from('profiles').select('full_name').eq('id', auth.user.id).maybeSingle()
      setProfile({ name: data?.full_name || auth.user.user_metadata?.full_name || auth.user.email?.split('@')[0] || 'User', email: auth.user.email || '' })
    })()
  }, [])

  useEffect(() => {
    if (!supabase) return
    const client = supabase
    const refreshUnread = async () => {
      const { data:auth } = await client.auth.getUser()
      if (!auth.user) { setUnreadCount(0); return }
      await client.rpc('process_due_task_reminders')
      const { count } = await client.from('notifications').select('id',{count:'exact',head:true}).eq('user_id',auth.user.id).eq('unread',true)
      setUnreadCount(count ?? 0)
    }
    void refreshUnread()
    window.addEventListener('taskflow-notifications-updated',refreshUnread)
    return () => window.removeEventListener('taskflow-notifications-updated',refreshUnread)
  }, [])

  useEffect(() => {
    const handleShortcut = (event:KeyboardEvent) => {
      if (!mobileOpen && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setSearchOpen((open) => !open)
      }
    }
    window.addEventListener('keydown',handleShortcut)
    return () => window.removeEventListener('keydown',handleShortcut)
  }, [mobileOpen])

  const selectedWorkspace = workspaces.find((item) => item.id === activeWorkspace) ?? workspaces.find((item) => item.type === 'Personal') ?? workspaces[0]
  const currentRole = selectedWorkspace?.members.find((member) => member.email === profile?.email)?.role
  const canCreateTasks = Boolean(profile && currentRole && currentRole !== 'Viewer')
  const changeWorkspace = (id: string) => {
    setActiveWorkspace(id)
    localStorage.setItem('taskflow-workspace', id)
    setWorkspaceOpen(false)
    window.location.reload()
  }
  const submitSearch = (event: FormEvent) => {
    event.preventDefault()
    navigate(`/tasks?search=${encodeURIComponent(search.trim())}`)
    setSearchOpen(false)
  }
  const renderLink = (item: (typeof navItems)[number] | (typeof bottomItems)[number]) => (
    <Link className={`nav-item ${location.pathname === item.path ? 'active' : ''}`} to={item.path} key={item.path} aria-label={item.label} aria-current={location.pathname === item.path ? 'page' : undefined} title={collapsed ? item.label : undefined} onClick={() => setMobileOpen(false)}>
      <item.icon size={19} strokeWidth={1.9} /><span>{item.label}</span>
    </Link>
  )

  return <div className={`app-shell ${collapsed ? 'is-collapsed' : ''}`}>
    <aside id="app-sidebar" className={`sidebar ${mobileOpen ? 'open' : ''}`} role={mobileOpen ? 'dialog' : undefined} aria-modal={mobileOpen || undefined} aria-label="TaskFlow menu">
      <div className="brand-row"><Link className="brand" to="/overview" aria-label="TaskFlow overview" onClick={() => setMobileOpen(false)}><span className="brand-mark"><Compass size={21} /></span><span className="brand-name">TaskFlow</span></Link><button ref={closeButton} className="icon-button sidebar-close" onClick={() => setMobileOpen(false)} aria-label="Close menu"><X size={20} /></button></div>
      <button className="workspace-switcher" aria-expanded={workspaceOpen} onClick={() => setWorkspaceOpen((open) => !open)}><span className="workspace-avatar">{(selectedWorkspace?.name ?? 'W').slice(0,1).toUpperCase()}</span><span className="workspace-copy"><strong>{selectedWorkspace?.name ?? 'Workspace'}</strong><small>{selectedWorkspace?.type ?? 'Loading'}</small></span><ChevronRight size={16} /></button>
      {workspaceOpen ? <div className="workspace-menu" role="menu">{workspaces.map((item) => <button role="menuitem" key={item.id} className={item.id === selectedWorkspace?.id ? 'active' : ''} onClick={() => changeWorkspace(item.id)}><strong>{item.name}</strong><small>{item.type}</small></button>)}<Link to="/workspaces" onClick={() => { setWorkspaceOpen(false); setMobileOpen(false) }}>Manage workspaces</Link></div> : null}
      <nav className="sidebar-nav" aria-label="Primary navigation"><div className="nav-section">{navItems.map(renderLink)}</div><div className="nav-section nav-section-bottom">{bottomItems.map(renderLink)}</div></nav>
      <button className="collapse-button" onClick={() => setCollapsed((value) => !value)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>{collapsed ? <ChevronRight size={17} /> : <ChevronLeft size={17} />}</button>
    </aside>
    {mobileOpen ? <button className="sidebar-backdrop" onClick={() => setMobileOpen(false)} aria-label="Close navigation" /> : null}
    {searchOpen && !mobileOpen ? <form className="global-search-panel" onSubmit={submitSearch}><label><Search size={17} /><input autoFocus value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search tasks by title" /></label><button type="submit" className="primary-button">Search</button><button type="button" className="secondary-button" onClick={() => setSearchOpen(false)}>Close</button></form> : null}
    <div className="shell-main" inert={mobileOpen}><header className="topbar"><button ref={menuButton} className="icon-button mobile-menu" onClick={() => { setSearchOpen(false); setMobileOpen(true) }} aria-expanded={mobileOpen} aria-controls="app-sidebar" aria-label="Open menu"><Menu size={20} /></button><button className="global-search" aria-label="Search tasks" onClick={() => setSearchOpen((open) => !open)}><Search size={17} /><span>Search tasks...</span><kbd>Ctrl K</kbd></button><div className="topbar-actions"><ThemeSelect /><button className="icon-button notification-button" aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`} onClick={() => navigate('/notifications')}><CircleAlert size={19} />{unreadCount > 0 ? <span className="notification-count">{unreadCount > 9 ? '9+' : unreadCount}</span> : null}</button><button className="profile-button" aria-label="Open profile" onClick={() => navigate('/settings')}><span className="profile-avatar">{(profile?.name || 'U').split(' ').map((part) => part[0]).join('').slice(0,2).toUpperCase()}</span><span className="profile-copy"><strong>{profile?.name}</strong><small>{profile?.email}</small></span></button></div></header><main className="main-content">{children}</main></div>
    <nav className="mobile-nav" inert={mobileOpen} aria-label="Mobile navigation"><Link to="/overview" className={location.pathname === '/overview' ? 'active' : ''}><BarChart3 size={21} /><span>Overview</span></Link><Link to="/tasks" className={location.pathname === '/tasks' ? 'active' : ''}><ListTodo size={21} /><span>Tasks</span></Link>{canCreateTasks ? <button className="mobile-create" aria-label="Create task" onClick={() => navigate('/tasks?create=1')}><Plus size={24} /></button> : <span className="mobile-create-placeholder" aria-hidden="true" />}<Link to="/calendar" className={location.pathname === '/calendar' ? 'active' : ''}><CalendarDays size={21} /><span>Calendar</span></Link><Link to="/settings" className={location.pathname === '/settings' ? 'active' : ''}><Settings size={21} /><span>Settings</span></Link></nav>
  </div>
}
