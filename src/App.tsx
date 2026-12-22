import { lazy, Suspense } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AppLayout } from './components/AppLayout'
import { AuthProvider } from './hooks/AuthProvider'
import { useAuth } from './hooks/useAuth'
import { ThemeProvider } from './lib/theme'
import { AuthPage } from './pages/AuthPage'
import { GoalDetailPage } from './pages/GoalDetailPage'
import { GoalsPage } from './pages/GoalsPage'
import { SettingsPage } from './pages/SettingsPage'
import { TasksPage } from './pages/TasksPage'
import { TodayPage } from './pages/TodayPage'

const ReviewPage = lazy(() =>
  import('./pages/ReviewPage').then((module) => ({ default: module.ReviewPage })),
)

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      retry: 1,
    },
  },
})

function ProtectedRoutes() {
  const { isAuthenticated, loading } = useAuth()

  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[var(--bg-canvas)] px-4 text-[var(--text-primary)]">
        <p role="status" className="font-mono-label text-sm font-semibold">
          Memeriksa sesi akun...
        </p>
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/masuk" replace />
  }

  return <AppLayout />
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/masuk" element={<AuthPage key="login" mode="login" />} />
              <Route path="/daftar" element={<AuthPage key="register" mode="register" />} />
              <Route element={<ProtectedRoutes />}>
                <Route index element={<TodayPage />} />
                <Route path="task" element={<TasksPage />} />
                <Route path="goal" element={<GoalsPage />} />
                <Route path="goal/:goalId" element={<GoalDetailPage />} />
                <Route
                  path="review"
                  element={
                    <Suspense
                      fallback={
                        <div
                          role="status"
                          className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-6 text-sm text-[var(--text-secondary)]"
                        >
                          Memuat halaman review...
                        </div>
                      }
                    >
                      <ReviewPage />
                    </Suspense>
                  }
                />
                <Route path="pengaturan" element={<SettingsPage />} />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  )
}
