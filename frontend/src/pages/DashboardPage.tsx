import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  IndianRupee,
  Laptop,
  Layers,
  ShieldAlert,
  TrendingUp,
  Wrench,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { dashboardApi } from '../api/client'
import { useAuth } from '../components/AuthContext'
import {
  DueSoonBadge,
  EmptyState,
  ErrorBanner,
  LoadingState,
  PageHeader,
  StatusBadge,
  UnderutilizedBadge,
} from '../components/UI'
import type {
  DashboardExpensesResponse,
  DashboardSummary,
  UpcomingRenewalsResponse,
} from '../types'
import { extractApiError, formatDate, formatINR, formatINRAxis } from '../utils/format'

const CHART_COLORS = ['#4f46e5', '#06b6d4', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#64748b']

const STATUS_COLORS: Record<string, string> = {
  Assigned: '#4f46e5',
  Available: '#10b981',
  'Under Maintenance': '#f59e0b',
  Retired: '#94a3b8',
}

export function DashboardPage() {
  const { canManage } = useAuth()
  const [summary, setSummary] = useState<DashboardSummary | null>(null)
  const [expenses, setExpenses] = useState<DashboardExpensesResponse | null>(null)
  const [upcoming, setUpcoming] = useState<UpcomingRenewalsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [expenseGroup, setExpenseGroup] = useState<'category' | 'provider'>('category')
  const [expensePeriod, setExpensePeriod] = useState<'monthly' | 'annual'>('monthly')

  const loadData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [s, e, u] = await Promise.all([
        dashboardApi.summary(),
        dashboardApi.expenses(),
        dashboardApi.upcomingRenewals(),
      ])
      setSummary(s)
      setExpenses(e)
      setUpcoming(u)
    } catch (err) {
      setError(extractApiError(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  if (loading) return <LoadingState label="Loading dashboard metrics..." />
  if (error || !summary || !expenses || !upcoming) {
    return <ErrorBanner message={error || 'Failed to load dashboard data.'} onRetry={loadData} />
  }

  const assignedRatio =
    summary.total_it_assets > 0
      ? Math.round((summary.assigned_assets / summary.total_it_assets) * 100)
      : 0

  const statCards = [
    {
      label: 'Total IT Assets',
      value: summary.total_it_assets,
      hint: `${summary.retired_assets} retired`,
      to: '/assets',
      icon: Laptop,
      accent: 'from-slate-600 to-slate-800 text-white',
    },
    {
      label: 'Assigned Assets',
      value: summary.assigned_assets,
      hint: `${assignedRatio}% of inventory`,
      to: '/assets?status=Assigned',
      icon: CheckCircle2,
      accent: 'from-indigo-500 to-indigo-700 text-white',
    },
    {
      label: 'Available Assets',
      value: summary.available_assets,
      hint: 'Ready to assign',
      to: '/assets?status=Available',
      icon: Layers,
      accent: 'from-emerald-500 to-teal-600 text-white',
    },
    {
      label: 'Under Maintenance',
      value: summary.assets_under_maintenance,
      hint: 'In servicing',
      to: '/assets?status=Under%20Maintenance',
      icon: Wrench,
      accent: 'from-amber-500 to-orange-500 text-white',
    },
    {
      label: 'Total Asset Value',
      value: formatINR(summary.total_it_asset_purchase_value),
      hint: 'Hardware capex',
      to: '/assets',
      icon: IndianRupee,
      accent: 'from-indigo-600 to-violet-600 text-white',
    },
    {
      label: 'Active Subscriptions',
      value: summary.active_software_subscriptions,
      hint: 'Recurring tools',
      to: '/subscriptions?status=Active',
      icon: CreditCard,
      accent: 'from-cyan-500 to-blue-600 text-white',
    },
    {
      label: 'Monthly Sub Expense',
      value: formatINR(summary.estimated_monthly_subscription_expenses),
      hint: 'Normalized INR/mo',
      to: '/budget',
      icon: TrendingUp,
      accent: 'from-indigo-500 to-blue-600 text-white',
    },
    {
      label: 'Annual Sub Expense',
      value: formatINR(summary.estimated_annual_subscription_expenses),
      hint: 'Projected run-rate',
      to: '/budget',
      icon: IndianRupee,
      accent: 'from-violet-500 to-purple-700 text-white',
    },
    {
      label: 'Renewing (30 Days)',
      value: summary.subscriptions_renewing_within_30_days,
      hint: 'IST renewal window',
      to: '/subscriptions',
      icon: CalendarClock,
      accent: 'from-amber-500 to-amber-600 text-white',
    },
    {
      label: 'Warranties Expiring (30d)',
      value: summary.assets_with_warranty_expiring_within_30_days,
      hint: 'Non-retired assets',
      to: '/assets',
      icon: ShieldAlert,
      accent: 'from-rose-500 to-red-600 text-white',
    },
    {
      label: 'Unused Licenses',
      value: summary.total_unused_software_licenses,
      hint: 'Reclaimable seats',
      to: '/budget',
      icon: AlertTriangle,
      accent: 'from-amber-500 to-orange-600 text-white',
    },
    {
      label: 'Est. Monthly Unused Cost',
      value: formatINR(summary.estimated_monthly_unused_license_cost),
      hint: 'Potential savings',
      to: '/budget',
      icon: IndianRupee,
      accent: 'from-rose-500 to-pink-600 text-white',
    },
  ]

  const barChartData =
    expenseGroup === 'category'
      ? expenses.expenses_by_category.map((item) => ({
          label: item.category,
          amount: expensePeriod === 'monthly' ? Number(item.monthly_cost) : Number(item.annual_cost),
          count: item.subscription_count,
        }))
      : expenses.expenses_by_provider.map((item) => ({
          label: item.provider,
          amount: expensePeriod === 'monthly' ? Number(item.monthly_cost) : Number(item.annual_cost),
          count: item.subscription_count,
        }))

  const assetStatusData = expenses.assets_by_status.map((item) => ({
    name: item.label,
    value: item.count,
  }))

  return (
    <div className="space-y-6 animate-enter">
      <PageHeader
        title="Technology Management Dashboard"
        description={`Consolidated overview of IT assets, software subscriptions, and INR recurring expenses as of ${formatDate(summary.as_of_date_ist)} (IST).`}
        actions={
          canManage ? (
            <>
              <Link to="/assets/new" className="btn-secondary">
                Add Asset
              </Link>
              <Link to="/subscriptions/new" className="btn-primary">
                Add Subscription
              </Link>
            </>
          ) : undefined
        }
      />

      {/* 12 Interactive Summary Metric Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 xl:gap-5">
        {statCards.map((card) => {
          const Icon = card.icon
          return (
            <Link
              key={card.label}
              to={card.to}
              className="card-interactive group p-4 xl:p-5 flex items-start justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500 flex items-center gap-1">
                  {card.label}
                  <ArrowUpRight className="h-3 w-3 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 text-indigo-500 transition-all" />
                </p>
                <p className="mt-1.5 text-xl xl:text-[22px] font-bold tracking-tight text-slate-900 tabular-nums truncate">
                  {card.value}
                </p>
                <p className="text-[11px] text-slate-400 mt-1">{card.hint}</p>
              </div>
              <div
                className={`rounded-xl p-2.5 shrink-0 bg-gradient-to-br shadow-sm ${card.accent}`}
              >
                <Icon className="h-4 w-4" />
              </div>
            </Link>
          )
        })}
      </section>

      {/* Visualizations Row */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="card p-5 lg:col-span-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {expensePeriod === 'monthly' ? 'Monthly' : 'Annual'} Subscription Expenses by{' '}
                {expenseGroup === 'category' ? 'Category' : 'Provider'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Active subscriptions only (cancelled and expired excluded)
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <div className="inline-flex rounded-xl bg-slate-100 p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setExpenseGroup('category')}
                  className={`px-2.5 py-1 rounded-lg transition-all ${
                    expenseGroup === 'category'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Category
                </button>
                <button
                  type="button"
                  onClick={() => setExpenseGroup('provider')}
                  className={`px-2.5 py-1 rounded-lg transition-all ${
                    expenseGroup === 'provider'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Provider
                </button>
              </div>
              <div className="inline-flex rounded-xl bg-slate-100 p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setExpensePeriod('monthly')}
                  className={`px-2.5 py-1 rounded-lg transition-all ${
                    expensePeriod === 'monthly'
                      ? 'bg-white text-indigo-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Monthly
                </button>
                <button
                  type="button"
                  onClick={() => setExpensePeriod('annual')}
                  className={`px-2.5 py-1 rounded-lg transition-all ${
                    expensePeriod === 'annual'
                      ? 'bg-white text-indigo-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Annual
                </button>
              </div>
            </div>
          </div>
          {barChartData.length === 0 ? (
            <EmptyState
              title="No active subscriptions"
              description="Add an active subscription to see recurring expense breakdowns."
            />
          ) : (
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={barChartData}
                  margin={{ top: 16, right: 20, left: 12, bottom: 52 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: '#475569' }}
                    angle={-22}
                    textAnchor="end"
                    interval={0}
                    height={56}
                    axisLine={{ stroke: '#cbd5e1' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#475569' }}
                    tickFormatter={formatINRAxis}
                    axisLine={false}
                    tickLine={false}
                    domain={[
                      0,
                      (dataMax: number) => Math.max(Math.ceil((dataMax * 1.15) / 5000) * 5000, 5000),
                    ]}
                  />
                  <Tooltip
                    cursor={{ fill: '#f1f5f9' }}
                    formatter={(value: number) => [
                      formatINR(value),
                      expensePeriod === 'monthly' ? 'Monthly Equivalent' : 'Annual Equivalent',
                    ]}
                    contentStyle={{
                      borderRadius: '0.85rem',
                      borderColor: '#e2e8f0',
                      boxShadow: '0 10px 25px -5px rgba(15, 23, 42, 0.1)',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="amount" radius={[8, 8, 0, 0]} maxBarSize={56}>
                    {barChartData.map((_, idx) => (
                      <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="card p-5 flex flex-col">
          <div className="mb-3">
            <h2 className="text-base font-semibold text-slate-900">IT Assets by Status</h2>
            <p className="text-xs text-slate-500 mt-0.5">Current hardware allocation</p>
          </div>
          {assetStatusData.length === 0 ? (
            <EmptyState title="No assets" description="Register IT assets to view status split." />
          ) : (
            <div className="relative h-80 flex-1">
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pb-7">
                <span className="text-2xl font-bold text-slate-900 tabular-nums">
                  {summary.total_it_assets}
                </span>
                <span className="text-[11px] font-medium text-slate-400">Total Assets</span>
              </div>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={assetStatusData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="45%"
                    innerRadius={58}
                    outerRadius={88}
                    paddingAngle={4}
                    strokeWidth={0}
                  >
                    {assetStatusData.map((entry, idx) => (
                      <Cell
                        key={entry.name}
                        fill={STATUS_COLORS[entry.name] || CHART_COLORS[idx % CHART_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      borderRadius: '0.85rem',
                      borderColor: '#e2e8f0',
                      boxShadow: '0 10px 25px -5px rgba(15, 23, 42, 0.1)',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </section>

      {/* Software License Utilization */}
      <section className="card p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Software License Utilization</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Active subscriptions below 50% utilization are highlighted for cost review
            </p>
          </div>
          <Link
            to="/subscriptions"
            className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 hover:bg-indigo-50 transition-colors"
          >
            View all <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        {expenses.license_utilization.length === 0 ? (
          <p className="text-sm text-slate-500 py-4">No active subscriptions found.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {expenses.license_utilization.map((item) => {
              const pct = Number(item.utilization_percent)
              return (
                <Link
                  key={item.id}
                  to={`/subscriptions/${item.id}`}
                  className={`block rounded-xl border p-4 transition-all duration-150 hover:-translate-y-0.5 hover:shadow-sm ${
                    item.is_underutilized
                      ? 'border-amber-200/90 bg-gradient-to-br from-amber-50/70 to-white hover:border-amber-300'
                      : 'border-slate-200/90 bg-white hover:border-indigo-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {item.subscription_name}
                      </p>
                      <p className="text-xs text-slate-500">{item.service_provider}</p>
                    </div>
                    {item.is_underutilized ? (
                      <UnderutilizedBadge percent={pct} />
                    ) : (
                      <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 tabular-nums">
                        {pct.toFixed(0)}%
                      </span>
                    )}
                  </div>
                  <div className="w-full bg-slate-200/80 rounded-full h-2 overflow-hidden">
                    <div
                      className={`h-2 rounded-full transition-all duration-500 ${
                        item.is_underutilized
                          ? 'bg-gradient-to-r from-amber-500 to-orange-500'
                          : 'bg-gradient-to-r from-indigo-600 to-violet-500'
                      }`}
                      style={{ width: `${Math.min(Math.max(pct, 0), 100)}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between mt-2.5 text-xs text-slate-600 tabular-nums">
                    <span>
                      {item.used_licenses} / {item.total_licenses} used ({item.unused_licenses}{' '}
                      unused)
                    </span>
                    <span className="font-semibold text-slate-700">
                      Unused est.: {formatINR(item.estimated_monthly_unused_cost, 2)}/mo
                    </span>
                  </div>
                </Link>
              )
            })}
          </div>
        )}
      </section>

      {/* Upcoming Renewals & Warranty Expiries */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200/80 flex items-center justify-between bg-slate-50/50">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Upcoming Renewals (Next 30 Days)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                {formatDate(upcoming.as_of_date_ist)} – {formatDate(upcoming.window_end_date_ist)}
              </p>
            </div>
            <span className="text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 px-2.5 py-0.5 rounded-full tabular-nums">
              {upcoming.upcoming_renewals.length} due
            </span>
          </div>
          {upcoming.upcoming_renewals.length === 0 ? (
            <p className="p-8 text-sm text-slate-500 text-center">
              No active subscriptions renewing in the next 30 days.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead className="bg-slate-50/80 text-[11px] text-slate-500 uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-2.5 text-left font-semibold">Subscription</th>
                    <th className="px-4 py-2.5 text-left font-semibold">Renewal Date</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Cost</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {upcoming.upcoming_renewals.map((sub) => (
                    <tr key={sub.id} className="hover:bg-indigo-50/30 transition-colors">
                      <td className="px-4 py-3">
                        <Link
                          to={`/subscriptions/${sub.id}`}
                          className="font-semibold text-indigo-600 hover:underline"
                        >
                          {sub.subscription_name}
                        </Link>
                        <p className="text-xs text-slate-500">
                          {sub.service_provider} · {sub.billing_cycle}
                        </p>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <p className="text-slate-900 font-medium tabular-nums">
                          {formatDate(sub.next_renewal_date)}
                        </p>
                        <div className="mt-1">
                          <DueSoonBadge days={sub.days_until_renewal} kind="renewal" />
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatINR(sub.subscription_cost)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200/80 flex items-center justify-between bg-slate-50/50">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Warranty Expiry (Next 30 Days)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">Non-retired IT assets</p>
            </div>
            <span className="text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 px-2.5 py-0.5 rounded-full tabular-nums">
              {upcoming.expiring_warranties.length} expiring
            </span>
          </div>
          {upcoming.expiring_warranties.length === 0 ? (
            <p className="p-8 text-sm text-slate-500 text-center">
              No asset warranties expiring in the next 30 days.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead className="bg-slate-50/80 text-[11px] text-slate-500 uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-2.5 text-left font-semibold">Asset</th>
                    <th className="px-4 py-2.5 text-left font-semibold">Status</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Expiry Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {upcoming.expiring_warranties.map((asset) => (
                    <tr key={asset.id} className="hover:bg-indigo-50/30 transition-colors">
                      <td className="px-4 py-3">
                        <Link
                          to={`/assets/${asset.id}`}
                          className="font-semibold text-indigo-600 hover:underline"
                        >
                          {asset.asset_name}
                        </Link>
                        <p className="text-xs text-slate-500">
                          {asset.asset_code}
                          {asset.assigned_employee_name ? ` · ${asset.assigned_employee_name}` : ''}
                        </p>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <StatusBadge status={asset.asset_status} />
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <p className="text-slate-900 font-medium tabular-nums">
                          {formatDate(asset.warranty_expiry_date)}
                        </p>
                        <div className="mt-1 flex justify-end">
                          <DueSoonBadge days={asset.days_until_expiry} kind="warranty" />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
