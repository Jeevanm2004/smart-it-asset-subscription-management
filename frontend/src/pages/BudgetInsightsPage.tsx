import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Copy, Lightbulb, Mail, PiggyBank, Send } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { budgetApi, dashboardApi, remindersApi } from '../api/client'
import { useAuth } from '../components/AuthContext'
import { useToast } from '../components/ToastContext'
import { ErrorBanner, LoadingState, PageHeader } from '../components/UI'
import type {
  BudgetSettings,
  BudgetVsExpenseResponse,
  RecommendationsResponse,
  ReminderResponse,
} from '../types'
import { extractApiError, formatINR, formatINRAxis } from '../utils/format'

export function BudgetInsightsPage() {
  const { isAdmin, canManage } = useAuth()
  const { showSuccess, showError } = useToast()

  const [budget, setBudget] = useState<BudgetSettings | null>(null)
  const [comparison, setComparison] = useState<BudgetVsExpenseResponse | null>(null)
  const [recs, setRecs] = useState<RecommendationsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [budgetInput, setBudgetInput] = useState('')
  const [budgetNotes, setBudgetNotes] = useState('')
  const [savingBudget, setSavingBudget] = useState(false)

  const [recipientInput, setRecipientInput] = useState('')
  const [sendingReminder, setSendingReminder] = useState(false)
  const [reminderResult, setReminderResult] = useState<ReminderResponse | null>(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [b, c, r] = await Promise.all([
        budgetApi.get(),
        dashboardApi.budgetVsExpense(),
        dashboardApi.recommendations(),
      ])
      setBudget(b)
      setComparison(c)
      setRecs(r)
      setBudgetInput(String(b.monthly_budget_inr))
      setBudgetNotes(b.notes || '')
    } catch (err) {
      setError(extractApiError(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const handleSaveBudget = async (e: FormEvent) => {
    e.preventDefault()
    const amount = Number(budgetInput)
    if (!Number.isFinite(amount) || amount <= 0) {
      showError('Monthly budget must be greater than zero.')
      return
    }
    setSavingBudget(true)
    try {
      await budgetApi.update(amount, budgetNotes || undefined)
      showSuccess('Monthly technology budget updated.')
      await loadData()
    } catch (err) {
      showError(extractApiError(err))
    } finally {
      setSavingBudget(false)
    }
  }

  const handleSendReminders = async (e: FormEvent) => {
    e.preventDefault()
    setSendingReminder(true)
    try {
      const emails = recipientInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
      const res = await remindersApi.sendUpcoming(emails.length ? emails : undefined)
      setReminderResult(res)
      showSuccess(res.sent ? res.message : 'Generated renewal email reminder preview.')
    } catch (err) {
      showError(extractApiError(err))
    } finally {
      setSendingReminder(false)
    }
  }

  if (loading) return <LoadingState label="Loading budget & cost insights..." />
  if (error || !budget || !comparison || !recs) {
    return <ErrorBanner message={error || 'Failed to load budget insights.'} onRetry={loadData} />
  }

  const chartData = [
    { name: 'Monthly Budget', amount: Number(comparison.monthly_budget_inr), color: '#4f46e5' },
    {
      name: 'Actual Monthly Spend',
      amount: Number(comparison.actual_monthly_expense_inr),
      color: comparison.is_over_budget ? '#e11d48' : '#10b981',
    },
  ]

  const severityStyles: Record<string, string> = {
    high: 'bg-rose-50 text-rose-700 border-rose-200',
    medium: 'bg-amber-50 text-amber-700 border-amber-200',
    low: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  }

  return (
    <div className="space-y-6 animate-enter">
      <PageHeader
        title="Budget, Insights & Reminders"
        description="Configure monthly technology budget, analyze cost variance, review savings opportunities, and trigger renewal reminders."
      />

      {/* Budget vs Expense KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 xl:gap-5">
        <div className="card p-4 xl:p-5 border-t-2 border-t-indigo-500">
          <p className="text-xs font-medium text-slate-500">Monthly Budget</p>
          <p className="text-xl font-bold text-slate-900 mt-1 tabular-nums">
            {formatINR(comparison.monthly_budget_inr)}
          </p>
        </div>
        <div className="card p-4 xl:p-5 border-t-2 border-t-cyan-500">
          <p className="text-xs font-medium text-slate-500">Actual Monthly Spend</p>
          <p className="text-xl font-bold text-slate-900 mt-1 tabular-nums">
            {formatINR(comparison.actual_monthly_expense_inr)}
          </p>
        </div>
        <div
          className={`card p-4 xl:p-5 border-t-2 ${
            comparison.is_over_budget ? 'border-t-rose-500' : 'border-t-emerald-500'
          }`}
        >
          <p className="text-xs font-medium text-slate-500">
            {comparison.is_over_budget ? 'Over Budget By' : 'Remaining Budget'}
          </p>
          <p
            className={`text-xl font-bold mt-1 tabular-nums ${
              comparison.is_over_budget ? 'text-rose-700' : 'text-emerald-700'
            }`}
          >
            {formatINR(Math.abs(Number(comparison.remaining_budget_inr)))}
          </p>
        </div>
        <div className="card p-4 xl:p-5 border-t-2 border-t-violet-500">
          <p className="text-xs font-medium text-slate-500">Est. Optimization Savings</p>
          <p className="text-xl font-bold text-indigo-700 mt-1 tabular-nums">
            {formatINR(recs.total_estimated_monthly_savings_inr)}/mo
          </p>
        </div>
      </div>

      {/* Chart + Config */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="card p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Budget vs. Active Monthly Expense
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Budget utilization: {Number(comparison.budget_utilization_percent).toFixed(1)}%
              </p>
            </div>
            <span
              className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${
                comparison.is_over_budget
                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                  : 'bg-emerald-50 text-emerald-700 border-emerald-200'
              }`}
            >
              {comparison.is_over_budget ? 'Over Budget' : 'Within Budget'}
            </span>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 24, left: 8, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#475569' }}
                  tickFormatter={formatINRAxis}
                />
                <Tooltip formatter={(val: number) => [formatINR(val), 'INR / Month']} />
                <Bar dataKey="amount" radius={[8, 8, 0, 0]} barSize={72}>
                  {chartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <form onSubmit={handleSaveBudget} className="card p-5 space-y-4">
          <div className="flex items-center gap-2">
            <PiggyBank className="h-5 w-5 text-indigo-600" />
            <h2 className="text-base font-semibold text-slate-900">Configure Monthly Budget</h2>
          </div>
          <div>
            <label className="label-text">Target Monthly Budget (INR)</label>
            <input
              type="number"
              required
              min="1"
              step="0.01"
              disabled={!isAdmin}
              value={budgetInput}
              onChange={(e) => setBudgetInput(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Notes</label>
            <textarea
              rows={3}
              disabled={!isAdmin}
              value={budgetNotes}
              onChange={(e) => setBudgetNotes(e.target.value)}
              className="input-field"
            />
          </div>
          {isAdmin ? (
            <button type="submit" disabled={savingBudget} className="btn-primary w-full">
              {savingBudget ? 'Saving...' : 'Update Budget'}
            </button>
          ) : (
            <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg p-2.5">
              Only <strong>Admin</strong> users can modify the organization budget.
            </p>
          )}
        </form>
      </div>

      {/* Cost Optimization Recommendations */}
      <section className="card p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Lightbulb className="h-5 w-5 text-amber-500" />
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Subscription Cost Optimization Recommendations
            </h2>
            <p className="text-xs text-slate-500">
              Automatically derived from active license utilization and billing cycles
            </p>
          </div>
        </div>
        {recs.recommendations.length === 0 ? (
          <p className="text-sm text-slate-500 py-4">
            Great job! No obvious cost optimization issues detected right now.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {recs.recommendations.map((rec, idx) => (
              <Link
                key={`${rec.subscription_id}-${rec.recommendation_type}-${idx}`}
                to={`/subscriptions/${rec.subscription_id}`}
                className="block rounded-xl border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/30 hover:-translate-y-0.5 hover:shadow-sm p-4 transition-all"
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900">{rec.title}</h3>
                  <span
                    className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full border ${
                      severityStyles[rec.severity] || severityStyles.low
                    }`}
                  >
                    {rec.severity}
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{rec.description}</p>
                <p className="text-xs font-semibold text-emerald-700 mt-2">
                  Est. impact: ~{formatINR(rec.estimated_monthly_savings_inr)}/month
                </p>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Renewal Email Reminders */}
      <section className="card p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Mail className="h-5 w-5 text-indigo-600" />
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Email Reminders for Upcoming Renewals
            </h2>
            <p className="text-xs text-slate-500">
              Sends via SMTP when configured in <code>.env</code>, or generates a dry-run preview
              otherwise.
            </p>
          </div>
        </div>
        {canManage ? (
          <form onSubmit={handleSendReminders} className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              placeholder="Recipient emails (comma-separated, leave blank for your email)"
              value={recipientInput}
              onChange={(e) => setRecipientInput(e.target.value)}
              className="input-field flex-1"
            />
            <button type="submit" disabled={sendingReminder} className="btn-primary shrink-0">
              <Send className="h-4 w-4" />
              {sendingReminder ? 'Preparing...' : 'Send / Preview Digest'}
            </button>
          </form>
        ) : (
          <p className="text-xs text-slate-500">
            Admin or Manager role required to trigger renewal reminders.
          </p>
        )}

        {reminderResult && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-800">{reminderResult.subject}</span>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 font-medium">
                  {reminderResult.mode === 'smtp' ? 'Sent via SMTP' : 'Dry-Run Preview'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(
                      `Subject: ${reminderResult.subject}\n\n${reminderResult.preview_text}`
                    )
                    showSuccess('Copied reminder email preview to clipboard.')
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                >
                  <Copy className="h-3 w-3" /> Copy
                </button>
              </div>
            </div>
            <p className="text-xs text-slate-600">{reminderResult.message}</p>
            <pre className="text-xs bg-white border border-slate-200 rounded-lg p-3 overflow-x-auto whitespace-pre-wrap text-slate-700 font-mono">
              {reminderResult.preview_text}
            </pre>
          </div>
        )}
      </section>
    </div>
  )
}
