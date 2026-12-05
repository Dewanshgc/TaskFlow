import { useEffect, useState, type ReactNode } from 'react'
import {
  BarChart3, CalendarDays, CheckCircle2, ChevronLeft, ChevronRight,
  CircleAlert, CircleCheck, Inbox, LayoutGrid, ListTodo, Menu,
  MessageCircleMore, Plus, Search, Settings, Star, Sun, UsersRound, X,
} from 'lucide-react'
import { useTheme } from '../providers/ThemeProvider'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'

const navItems = [
  { label: 'Overview', icon: LayoutGrid, path: '/overview' },
  { label: 'My Tasks', icon: ListTodo, path: '/tasks' },
  { label: 'Today', icon: CircleCheck, path: '/today' },
  { label: 'Upcoming', icon: CalendarDays, path: '/upcoming' },
  { label: 'Calendar', icon: CalendarDays, path: '/calendar' },
  { label: 'Important', icon: Star, path: '/important' },
  { label: 'Inbox', icon: Inbox, path: '/inbox' },
  { label: 'Completed', icon: CheckCircle2, path: '/completed' },
]

const bottomItems = [
  { label: 'Workspaces', icon: UsersRound, path: '/workspaces' },
  { label: 'AI Assistant', icon: MessageCircleMore, path: '/assistant' },
  { label: 'Settings', icon: Settings, path: '/settings' },
]

export function AppShell({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [profile, setProfile] = useState<{ email: string; name: string } | null>(null)
  const { mode, setMode } = useTheme()
  const navigate = useNavigate()

  useEffect(() => {
    const fetchProfile = async () => {
      if (!supabase) return
      const { data: auth } = await supabase.auth.getUser()
      const user = auth.user
      if (!user) return
      const { data } = await supabase.from('profiles').select('full_name').eq('id', user.id).maybeSingle()
      setProfile({ name: data?.full_name || user.user_metadata?.full_name || user.email?.split('@')[0] || 'User', email: user.email || '' })
    }
    void fetchProfile()
  }, [])

  const navLink = (item: (typeof navItems)[number] | (typeof bottomItems)[number]) => (
    <a className={`nav-item ${item.path === '/overview' ? 'active' : ''}`} href={item.path} key={item.path} title={collapsed ? item.label : undefined}>
      <item.icon size={19} strokeWidth={1.9} />
      <span>{item.label}</span>
    </a>
  )

  return (
    <div className={`app-shell ${collapsed ? 'is-collapsed' : ''}`}>
      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`}>
        <div className="brand-row">
          <a className="brand" href="/overview" aria-label="TaskFlow overview">
            <span className="brand-mark"><CheckCircle2 size={20} /></span>
            <span className="brand-name">TaskFlow</span>
          </a>
          <button className="icon-button sidebar-close" onClick={() => setMobileOpen(false)} aria-label="Close menu"><X size={20} /></button>
        </div>

        <button className="workspace-switcher">
          <span className="workspace-avatar">P</span>
          <span className="workspace-copy"><strong>Personal</strong><small>Free workspace</small></span>
          <ChevronRight size={16} />
        </button>

        <nav className="sidebar-nav" aria-label="Primary navigation">
          <div className="nav-section">{navItems.map(navLink)}</div>
          <div className="nav-section nav-section-bottom">{bottomItems.map(navLink)}</div>
        </nav>

        <button className="collapse-button" onClick={() => setCollapsed((value) => !value)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
          {collapsed ? <ChevronRight size={17} /> : <ChevronLeft size={17} />}
        </button>
      </aside>

      {mobileOpen ? <button className="sidebar-backdrop" onClick={() => setMobileOpen(false)} aria-label="Close navigation" /> : null}

      <div className="shell-main">
        <header className="topbar">
          <button className="icon-button mobile-menu" onClick={() => setMobileOpen(true)} aria-label="Open menu"><Menu size={20} /></button>
          <button className="global-search">
            <Search size={17} />
            <span>Search tasks, projects...</span>
            <kbd>⌘ K</kbd>
          </button>
          <div className="topbar-actions">
            <button className="icon-button" onClick={() => setMode(mode === 'dark' ? 'light' : 'dark')} aria-label="Toggle theme"><Sun size={19} /></button>
            <button className="icon-button notification-button" aria-label="Notifications" onClick={() => navigate('/notifications')}><CircleAlert size={19} /><span /></button>
            <button className="profile-button" aria-label="Open profile" onClick={() => navigate('/settings')}>
              <span className="profile-avatar">{(profile?.name || 'U').split(' ').map((part) => part[0]).join('').slice(0,2).toUpperCase()}</span>
              <span className="profile-copy">
                <strong>{profile?.name}</strong>
                <small>{profile?.email}</small>
              </span>
            </button>
          </div>
        </header>
        <main className="main-content">{children}</main>
      </div>

      <nav className="mobile-nav" aria-label="Mobile navigation">
        <a href="/overview" className="active"><BarChart3 size={21} /><span>Overview</span></a>
        <a href="/tasks"><ListTodo size={21} /><span>Tasks</span></a>
        <button className="mobile-create" aria-label="Create task"><Plus size={24} /></button>
        <a href="/calendar"><CalendarDays size={21} /><span>Calendar</span></a>
        <a href="/settings"><Settings size={21} /><span>Settings</span></a>
      </nav>
    </div>
  )
}
