import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Download, Plus, RefreshCw, RotateCcw, Search, X } from 'lucide-react'
import { downloadAuthenticatedBlob, subscriptionsApi } from '../api/client'
import { useAuth } from '../components/AuthContext'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { useToast } from '../components/ToastContext'
import {
  DueSoonBadge,
  EmptyState,
  ErrorBanner,
  LoadingState,
  PageHeader,
  StatusBadge,
  UnderutilizedBadge,
} from '../components/UI'
import {
  BILLING_CYCLES,
  SUBSCRIPTION_CATEGORIES,
  SUBSCRIPTION_STATUSES,
  type BillingCycle,
  type Subscription,
  type SubscriptionCategory,
  type SubscriptionStatus,
} from '../types'
import { daysUntilDateIST, extractApiError, formatDate, formatINR } from '../utils/format'

export function SubscriptionListPage() {
  const { showSuccess, showError } = useToast()
  const { canManage } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [renewingId, setRenewingId] = useState<number | null>(null)
  const [confirmSub, setConfirmSub] = useState<Subscription | null>(null)

  const [search, setSearch] = useState('')
  const [category, setCategory] = useState<SubscriptionCategory | ''>('')
  const [status, setStatus] = useState<SubscriptionStatus | ''>(
    (searchParams.get('status') as SubscriptionStatus | null) || ''
  )
  const [billingCycle, setBillingCycle] = useState<BillingCycle | ''>('')

  useEffect(() => {
    setStatus((searchParams.get('status') as SubscriptionStatus | null) || '')
  }, [searchParams])

  const hasActiveFilters = Boolean(search || category || status || billingCycle)
  const clearFilters = () => {
    setSearch('')
    setCategory('')
    setStatus('')
    setBillingCycle('')
    setSearchParams({})
  }

  const fetchSubscriptions = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await subscriptionsApi.list({
        status,
        category,
        billing_cycle: billingCycle,
        search: search || undefined,
      })
      setSubscriptions(data)
    } catch (err) {
      setError(extractApiError(err))
    } finally {
      setLoading(false)
    }
  }, [status, category, billingCycle, search])

  useEffect(() => {
    const timer = window.setTimeout(fetchSubscriptions, 200)
    return () => window.clearTimeout(timer)
  }, [fetchSubscriptions])

  const handleRenew = async (sub: Subscription) => {
    setRenewingId(sub.id)
    try {
      const updated = await subscriptionsApi.renew(sub.id)
      setSubscriptions((prev) => prev.map((item) => (item.id === updated.id ? updated : item)))
      setConfirmSub(null)
      showSuccess(
        `"${sub.subscription_name}" renewed. Next renewal: ${formatDate(updated.next_renewal_date)}.`
      )
    } catch (err) {
      showError(extractApiError(err))
    } finally {
      setRenewingId(null)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Software Subscriptions"
        description="Track recurring SaaS & cloud spend, license utilization, and upcoming renewal dates."
        actions={
          <>
            <button
              onClick={() =>
                downloadAuthenticatedBlob('/export/subscriptions.csv', 'subscriptions.csv').catch(
                  (err) => showError(extractApiError(err))
                )
              }
              className="btn-secondary"
            >
              <Download className="h-4 w-4" /> Export CSV
            </button>
            {canManage && (
              <Link to="/subscriptions/new" className="btn-primary">
                <Plus className="h-4 w-4" /> Add Subscription
              </Link>
            )}
          </>
        }
      />

      {/* Filters */}
      <div className="card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Search name or provider..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input-field pl-10 pr-9"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as SubscriptionCategory | '')}
          className="input-field"
        >
          <option value="">All Categories</option>
          {SUBSCRIPTION_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          value={billingCycle}
          onChange={(e) => setBillingCycle(e.target.value as BillingCycle | '')}
          className="input-field"
        >
          <option value="">All Billing Cycles</option>
          {BILLING_CYCLES.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as SubscriptionStatus | '')}
          className="input-field"
        >
          <option value="">All Statuses</option>
          {SUBSCRIPTION_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <div className="flex items-center justify-between gap-3 sm:col-span-2 lg:col-span-4 pt-2 border-t border-slate-100">
          <span className="text-xs text-slate-500 tabular-nums">
            Showing <strong className="text-slate-800">{subscriptions.length}</strong> subscription
            {subscriptions.length === 1 ? '' : 's'}
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:text-indigo-800"
            >
              <RotateCcw className="h-3 w-3" /> Clear all filters
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <LoadingState label="Loading subscriptions..." />
      ) : error ? (
        <ErrorBanner message={error} onRetry={fetchSubscriptions} />
      ) : subscriptions.length === 0 ? (
        <EmptyState
          title="No subscriptions found"
          description="Adjust your filters or add a new software subscription."
          action={
            canManage ? (
              <Link to="/subscriptions/new" className="btn-primary">
                <Plus className="h-4 w-4" /> Add Subscription
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full text-[13px]">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-3 py-3 text-left font-semibold">Subscription</th>
                  <th className="px-3 py-3 text-left font-semibold">Provider</th>
                  <th className="px-3 py-3 text-left font-semibold">Category</th>
                  <th className="px-3 py-3 text-right font-semibold">Cost / Cycle</th>
                  <th className="px-3 py-3 text-left font-semibold">Next Renewal</th>
                  <th className="px-3 py-3 text-left font-semibold">Utilization</th>
                  <th className="px-3 py-3 text-left font-semibold">Status</th>
                  <th className="px-3 py-3 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {subscriptions.map((sub) => {
                  const pct = Number(sub.license_utilization_percent)
                  const warn = sub.subscription_status === 'Active' && sub.is_underutilized
                  const daysToRenewal =
                    sub.subscription_status === 'Active'
                      ? daysUntilDateIST(sub.next_renewal_date)
                      : null
                  return (
                    <tr
                      key={sub.id}
                      className={`transition-colors ${
                        warn
                          ? 'bg-amber-50/40 hover:bg-amber-50/80'
                          : 'hover:bg-indigo-50/30'
                      }`}
                    >
                      <td className="px-3 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Link
                            to={`/subscriptions/${sub.id}`}
                            className="font-medium text-indigo-600 hover:underline"
                          >
                            {sub.subscription_name}
                          </Link>
                          {warn && <UnderutilizedBadge percent={pct} />}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-slate-600">{sub.service_provider}</td>
                      <td className="px-3 py-3 text-slate-600">{sub.subscription_category}</td>
                      <td className="px-3 py-3 text-right tabular-nums whitespace-nowrap">
                        <p className="font-medium text-slate-900">
                          {formatINR(sub.subscription_cost)}
                        </p>
                        <p className="text-[11px] text-slate-500">{sub.billing_cycle}</p>
                      </td>
                      <td className="px-3 py-3 text-slate-700 tabular-nums whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span>{formatDate(sub.next_renewal_date)}</span>
                          {daysToRenewal !== null && daysToRenewal <= 30 && (
                            <DueSoonBadge days={daysToRenewal} kind="renewal" />
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-3 min-w-[130px] tabular-nums">
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="text-slate-600">
                            {sub.used_licenses}/{sub.total_licenses}
                          </span>
                          <span
                            className={`font-semibold ${
                              warn ? 'text-amber-700' : 'text-slate-700'
                            }`}
                          >
                            {pct.toFixed(0)}%
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
                          <div
                            className={`h-1.5 rounded-full ${
                              warn ? 'bg-amber-500' : 'bg-indigo-600'
                            }`}
                            style={{ width: `${Math.min(Math.max(pct, 0), 100)}%` }}
                          />
                        </div>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <StatusBadge status={sub.subscription_status} />
                      </td>
                      <td className="px-3 py-3 text-right whitespace-nowrap">
                        {sub.subscription_status === 'Active' && canManage ? (
                          <button
                            onClick={() => setConfirmSub(sub)}
                            disabled={renewingId === sub.id}
                            className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-800 disabled:opacity-50"
                          >
                            <RefreshCw
                              className={`h-3.5 w-3.5 ${
                                renewingId === sub.id ? 'animate-spin' : ''
                              }`}
                            />
                            Renew
                          </button>
                        ) : (
                          <Link
                            to={`/subscriptions/${sub.id}`}
                            className="text-xs font-medium text-slate-500 hover:text-slate-700"
                          >
                            View
                          </Link>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmSub)}
        title="Renew Subscription"
        message={
          confirmSub
            ? `Advance the next renewal date for "${confirmSub.subscription_name}" (${confirmSub.billing_cycle}) from ${formatDate(confirmSub.next_renewal_date)} and log it in renewal history?`
            : ''
        }
        confirmLabel="Confirm Renewal"
        loading={confirmSub !== null && renewingId === confirmSub.id}
        onConfirm={() => confirmSub && handleRenew(confirmSub)}
        onCancel={() => setConfirmSub(null)}
      />
    </div>
  )
}
