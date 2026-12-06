import { lazy, Suspense } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import './App.css'
import './fantasy.css'
import { AppShell } from './components/AppShell'
const LoginPage = lazy(() => import('./features/auth/AuthPages').then((module) => ({ default: module.LoginPage })))
const RegisterPage = lazy(() => import('./features/auth/AuthPages').then((module) => ({ default: module.RegisterPage })))
const ForgotPasswordPage = lazy(() => import('./features/auth/AuthPages').then((module) => ({ default: module.ForgotPasswordPage })))
const ResetPasswordPage = lazy(() => import('./features/auth/AuthPages').then((module) => ({ default: module.ResetPasswordPage })))
const VerificationPage = lazy(() => import('./features/auth/AuthPages').then((module) => ({ default: module.VerificationPage })))
import { useAuth } from './hooks/useAuth'
import { ThemeProvider } from './providers/ThemeProvider'
const Dashboard = lazy(() => import('./features/dashboard/Dashboard').then((module) => ({ default: module.Dashboard })))
const TaskManagementPage = lazy(() => import('./features/tasks/TaskManagementPage').then((module) => ({ default: module.TaskManagementPage })))
const CalendarPage = lazy(() => import('./features/calendar/CalendarPage').then((module) => ({ default: module.CalendarPage })))
const WorkspacesPage = lazy(() => import('./features/workspaces/WorkspacesPage').then((module) => ({ default: module.WorkspacesPage })))
const TaskViewsPage = lazy(() => import('./features/taskViews/TaskViewsPage').then((module) => ({ default: module.TaskViewsPage })))
const AssistantPage = lazy(() => import('./features/assistant/AssistantPage').then((module) => ({ default: module.AssistantPage })))
const NotificationsPage = lazy(() => import('./features/notifications/NotificationsPage').then((module) => ({ default: module.NotificationsPage })))
const SettingsPage = lazy(() => import('./features/settings/SettingsPage').then((module) => ({ default: module.SettingsPage })))

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 1 } },
})

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { session, loading, configured } = useAuth()
  const location = useLocation()

  if (loading) return <div className="route-loading"><span className="loading-spinner" /></div>
  if (!configured) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return children
}

function TaskRoute({ completed=false }: { completed?:boolean }) {
  const location=useLocation()
  const params=new URLSearchParams(location.search)
  return <ProtectedRoute><AppShell><TaskManagementPage
    key={`${location.pathname}${location.search}`}
    initialStatus={completed?'completed':'all'}
    initialSearch={params.get('search')??''}
    openOnMount={params.get('create')==='1'}
    focusReminder={params.get('reminder')==='1'}
  /></AppShell></ProtectedRoute>
}

function AppRoutes() {
  return (
    <Suspense fallback={<div className="route-loading"><span className="loading-spinner" /></div>}><Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/verify-email" element={<VerificationPage />} />
      <Route path="/overview" element={<ProtectedRoute><AppShell><Dashboard /></AppShell></ProtectedRoute>} />
      <Route path="/tasks" element={<TaskRoute />} />
      <Route path="/calendar" element={<ProtectedRoute><AppShell><CalendarPage /></AppShell></ProtectedRoute>} />
      <Route path="/workspaces" element={<ProtectedRoute><AppShell><WorkspacesPage /></AppShell></ProtectedRoute>} />
      <Route path="/important" element={<ProtectedRoute><AppShell><TaskViewsPage mode="important" /></AppShell></ProtectedRoute>} />
      <Route path="/inbox" element={<ProtectedRoute><AppShell><TaskViewsPage mode="inbox" /></AppShell></ProtectedRoute>} />
      <Route path="/upcoming" element={<ProtectedRoute><AppShell><TaskViewsPage mode="upcoming" /></AppShell></ProtectedRoute>} />
      <Route path="/today" element={<ProtectedRoute><AppShell><TaskViewsPage mode="today" /></AppShell></ProtectedRoute>} />
      <Route path="/completed" element={<TaskRoute completed />} />
      <Route path="/assistant" element={<ProtectedRoute><AppShell><AssistantPage /></AppShell></ProtectedRoute>} />
      <Route path="/notifications" element={<ProtectedRoute><AppShell><NotificationsPage /></AppShell></ProtectedRoute>} />
      <Route path="/settings" element={<ProtectedRoute><AppShell><SettingsPage /></AppShell></ProtectedRoute>} />
      <Route path="/" element={<Navigate to="/overview" replace />} />
      <Route path="*" element={<Navigate to="/overview" replace />} />
    </Routes></Suspense>
  )
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <BrowserRouter><AppRoutes /></BrowserRouter>
      </ThemeProvider>
    </QueryClientProvider>
  )
}

export default App
