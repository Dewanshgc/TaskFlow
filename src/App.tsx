import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import './App.css'
import { AppShell } from './components/AppShell'
import { ForgotPasswordPage, LoginPage, RegisterPage, ResetPasswordPage, VerificationPage } from './features/auth/AuthPages'
import { Dashboard } from './features/dashboard/Dashboard'
import { useAuth } from './hooks/useAuth'
import { ThemeProvider } from './providers/ThemeProvider'
import { TaskManagementPage } from './features/tasks/TaskManagementPage'
import { CalendarPage } from './features/calendar/CalendarPage'
import { WorkspacesPage } from './features/workspaces/WorkspacesPage'
import { TaskViewsPage } from './features/taskViews/TaskViewsPage'
import { AssistantPage } from './features/assistant/AssistantPage'
import { NotificationsPage } from './features/notifications/NotificationsPage'
import { SettingsPage } from './features/settings/SettingsPage'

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

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/verify-email" element={<VerificationPage />} />
      <Route path="/overview" element={<ProtectedRoute><AppShell><Dashboard /></AppShell></ProtectedRoute>} />
      <Route path="/tasks" element={<ProtectedRoute><AppShell><TaskManagementPage /></AppShell></ProtectedRoute>} />
      <Route path="/calendar" element={<ProtectedRoute><AppShell><CalendarPage /></AppShell></ProtectedRoute>} />
      <Route path="/workspaces" element={<ProtectedRoute><AppShell><WorkspacesPage /></AppShell></ProtectedRoute>} />
      <Route path="/important" element={<ProtectedRoute><AppShell><TaskViewsPage mode="important" /></AppShell></ProtectedRoute>} />
      <Route path="/inbox" element={<ProtectedRoute><AppShell><TaskViewsPage mode="inbox" /></AppShell></ProtectedRoute>} />
      <Route path="/upcoming" element={<ProtectedRoute><AppShell><TaskViewsPage mode="upcoming" /></AppShell></ProtectedRoute>} />
      <Route path="/today" element={<ProtectedRoute><AppShell><TaskViewsPage mode="upcoming" /></AppShell></ProtectedRoute>} />
      <Route path="/completed" element={<ProtectedRoute><AppShell><TaskManagementPage /></AppShell></ProtectedRoute>} />
      <Route path="/assistant" element={<ProtectedRoute><AppShell><AssistantPage /></AppShell></ProtectedRoute>} />
      <Route path="/notifications" element={<ProtectedRoute><AppShell><NotificationsPage /></AppShell></ProtectedRoute>} />
      <Route path="/settings" element={<ProtectedRoute><AppShell><SettingsPage /></AppShell></ProtectedRoute>} />
      <Route path="/" element={<Navigate to="/overview" replace />} />
      <Route path="*" element={<Navigate to="/overview" replace />} />
    </Routes>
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
