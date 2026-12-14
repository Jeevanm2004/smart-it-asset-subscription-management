import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './components/AuthContext'
import { Layout } from './components/Layout'
import { LoadingState } from './components/UI'
import { LoginPage } from './pages/LoginPage'
import { DashboardPage } from './pages/DashboardPage'
import { EmployeesPage } from './pages/EmployeesPage'
import { AssetListPage } from './pages/AssetListPage'
import { AssetCreatePage } from './pages/AssetCreatePage'
import { AssetDetailPage } from './pages/AssetDetailPage'
import { SubscriptionListPage } from './pages/SubscriptionListPage'
import { SubscriptionCreatePage } from './pages/SubscriptionCreatePage'
import { SubscriptionDetailPage } from './pages/SubscriptionDetailPage'
import { BudgetInsightsPage } from './pages/BudgetInsightsPage'

function ProtectedLayout() {
  const { user, loading } = useAuth()
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="w-full max-w-sm">
          <LoadingState label="Checking session..." />
        </div>
      </div>
    )
  }
  if (!user) return <Navigate to="/login" replace />
  return <Layout />
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<ProtectedLayout />}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/employees" element={<EmployeesPage />} />
        <Route path="/assets" element={<AssetListPage />} />
        <Route path="/assets/new" element={<AssetCreatePage />} />
        <Route path="/assets/:id" element={<AssetDetailPage />} />
        <Route path="/subscriptions" element={<SubscriptionListPage />} />
        <Route path="/subscriptions/new" element={<SubscriptionCreatePage />} />
        <Route path="/subscriptions/:id" element={<SubscriptionDetailPage />} />
        <Route path="/budget" element={<BudgetInsightsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
