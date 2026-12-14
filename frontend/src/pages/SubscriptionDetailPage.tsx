import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, History, RefreshCw } from 'lucide-react'
import { subscriptionsApi } from '../api/client'
import { useAuth } from '../components/AuthContext'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { useToast } from '../components/ToastContext'
import {
  DueSoonBadge,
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
  type SubscriptionRenewalHistoryItem,
  type SubscriptionStatus,
} from '../types'
import { daysUntilDateIST, extractApiError, formatDate, formatINR } from '../utils/format'

export function SubscriptionDetailPage() {
  const { id } = useParams<{ id: string }>()
  const subId = Number(id)
  const { showSuccess, showError } = useToast()
  const { canManage } = useAuth()

  const [sub, setSub] = useState<Subscription | null>(null)
  const [history, setHistory] = useState<SubscriptionRenewalHistoryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [renewing, setRenewing] = useState(false)
  const [confirmRenewOpen, setConfirmRenewOpen] = useState(false)

  // Form state
  const [subscriptionName, setSubscriptionName] = useState('')
  const [serviceProvider, setServiceProvider] = useState('')
  const [subscriptionCategory, setSubscriptionCategory] =
    useState<SubscriptionCategory>('Productivity Software')
  const [subscriptionCost, setSubscriptionCost] = useState('')
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('Monthly')
  const [startDate, setStartDate] = useState('')
  const [nextRenewalDate, setNextRenewalDate] = useState('')
  const [totalLicenses, setTotalLicenses] = useState('')
  const [usedLicenses, setUsedLicenses] = useState('')
  const [subscriptionStatus, setSubscriptionStatus] = useState<SubscriptionStatus>('Active')
  const [autoRenewal, setAutoRenewal] = useState(true)
  const [notes, setNotes] = useState('')

  const syncForm = (data: Subscription) => {
    setSubscriptionName(data.subscription_name)
    setServiceProvider(data.service_provider)
    setSubscriptionCategory(data.subscription_category)
    setSubscriptionCost(String(data.subscription_cost))
    setBillingCycle(data.billing_cycle)
    setStartDate(data.subscription_start_date)
    setNextRenewalDate(data.next_renewal_date)
    setTotalLicenses(String(data.total_licenses))
    setUsedLicenses(String(data.used_licenses))
    setSubscriptionStatus(data.subscription_status)
    setAutoRenewal(data.auto_renewal)
    setNotes(data.notes || '')
  }

  const loadData = useCallback(async () => {
    if (!Number.isFinite(subId)) {
      setError('Invalid subscription ID.')
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const [data, histData] = await Promise.all([
        subscriptionsApi.get(subId),
        subscriptionsApi.history(subId),
      ])
      setSub(data)
      setHistory(histData)
      syncForm(data)
    } catch (err) {
      setError(extractApiError(err))
    } finally {
      setLoading(false)
    }
  }, [subId])

  useEffect(() => {
    loadData()
  }, [loadData])

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    const cost = Number(subscriptionCost)
    const total = Number(totalLicenses)
    const used = Number(usedLicenses)
    if (!Number.isFinite(cost) || cost <= 0) {
      showError('Subscription cost must be greater than zero.')
      return
    }
    if (!Number.isInteger(total) || total <= 0) {
      showError('Purchased licenses must be a whole number greater than zero.')
      return
    }
    if (!Number.isInteger(used) || used < 0 || used > total) {
      showError('Used licenses cannot exceed purchased licenses.')
      return
    }
    if (nextRenewalDate < startDate) {
      showError('Next renewal date cannot be earlier than the subscription start date.')
      return
    }
    setSaving(true)
    try {
      const updated = await subscriptionsApi.update(subId, {
        subscription_name: subscriptionName,
        service_provider: serviceProvider,
        subscription_category: subscriptionCategory,
        subscription_cost: cost,
        billing_cycle: billingCycle,
        subscription_start_date: startDate,
        next_renewal_date: nextRenewalDate,
        total_licenses: total,
        used_licenses: used,
        subscription_status: subscriptionStatus,
        auto_renewal: autoRenewal,
        notes: notes || null,
      })
      setSub(updated)
      syncForm(updated)
      showSuccess('Subscription details updated successfully.')
    } catch (err) {
      showError(extractApiError(err))
    } finally {
      setSaving(false)
    }
  }

  const handleRenew = async () => {
    setRenewing(true)
    try {
      const updated = await subscriptionsApi.renew(subId)
      setSub(updated)
      syncForm(updated)
      setConfirmRenewOpen(false)
      subscriptionsApi.history(subId).then(setHistory).catch(() => {})
      showSuccess(`Subscription renewed! Next renewal date: ${formatDate(updated.next_renewal_date)}.`)
    } catch (err) {
      showError(extractApiError(err))
    } finally {
      setRenewing(false)
    }
  }

  if (loading) return <LoadingState label="Loading subscription details..." />
  if (error || !sub) {
    return <ErrorBanner message={error || 'Subscription not found.'} onRetry={loadData} />
  }

  const utilPct = Number(sub.license_utilization_percent)

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/subscriptions"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 mb-3"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Subscriptions
        </Link>
        <PageHeader
          title={sub.subscription_name}
          description={`${sub.service_provider} · ${sub.subscription_category} · ${sub.billing_cycle}`}
          actions={
            <>
              <StatusBadge status={sub.subscription_status} />
              {sub.subscription_status === 'Active' && canManage && (
                <button
                  onClick={() => setConfirmRenewOpen(true)}
                  disabled={renewing}
                  className="btn-primary"
                >
                  <RefreshCw className={`h-4 w-4 ${renewing ? 'animate-spin' : ''}`} />
                  {renewing ? 'Renewing...' : 'Renew Subscription'}
                </button>
              )}
            </>
          }
        />
      </div>

      {/* Key Financial & License Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 xl:gap-5">
        <div className="card p-4 xl:p-5 border-t-2 border-t-indigo-500">
          <p className="text-xs font-medium text-slate-500">Monthly Equivalent Cost</p>
          <p className="text-xl font-bold text-slate-900 mt-1 tabular-nums">
            {formatINR(sub.monthly_equivalent_cost, 2)}
          </p>
        </div>
        <div className="card p-4 xl:p-5 border-t-2 border-t-violet-500">
          <p className="text-xs font-medium text-slate-500">Annual Equivalent Cost</p>
          <p className="text-xl font-bold text-slate-900 mt-1 tabular-nums">
            {formatINR(sub.annual_equivalent_cost, 2)}
          </p>
        </div>
        <div
          className={`card p-4 xl:p-5 border-t-2 ${
            sub.is_underutilized ? 'border-t-amber-500' : 'border-t-emerald-500'
          }`}
        >
          <p className="text-xs font-medium text-slate-500">License Utilization</p>
          <div className="flex items-center gap-2 mt-1">
            <p
              className={`text-xl font-bold tabular-nums ${
                sub.is_underutilized ? 'text-amber-700' : 'text-emerald-700'
              }`}
            >
              {utilPct.toFixed(0)}%
            </p>
            {sub.is_underutilized && <UnderutilizedBadge percent={utilPct} />}
          </div>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            {sub.used_licenses} used · {sub.unused_licenses} unused of {sub.total_licenses}
          </p>
        </div>
        <div className="card p-4 xl:p-5 border-t-2 border-t-rose-500">
          <p className="text-xs font-medium text-slate-500">Est. Monthly Unused Cost</p>
          <p className="text-xl font-bold text-rose-700 mt-1 tabular-nums">
            {formatINR(sub.estimated_monthly_unused_cost, 2)}
          </p>
        </div>
      </div>

      {/* Edit Form */}
      <form onSubmit={handleSave} className="card p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900">Subscription Settings</h2>
          <div className="flex items-center gap-2 text-xs text-slate-500 tabular-nums">
            <span>
              Next Renewal:{' '}
              <strong className="text-slate-800">{formatDate(sub.next_renewal_date)}</strong>
            </span>
            {sub.subscription_status === 'Active' &&
              (() => {
                const days = daysUntilDateIST(sub.next_renewal_date)
                return days !== null && days <= 30 ? (
                  <DueSoonBadge days={days} kind="renewal" />
                ) : null
              })()}
          </div>
        </div>

        <fieldset disabled={!canManage} className="space-y-5 disabled:opacity-90">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="label-text">Subscription Name *</label>
            <input
              type="text"
              required
              value={subscriptionName}
              onChange={(e) => setSubscriptionName(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Service Provider *</label>
            <input
              type="text"
              required
              value={serviceProvider}
              onChange={(e) => setServiceProvider(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Category *</label>
            <select
              value={subscriptionCategory}
              onChange={(e) => setSubscriptionCategory(e.target.value as SubscriptionCategory)}
              className="input-field"
            >
              {SUBSCRIPTION_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-text">Subscription Cost (INR) *</label>
            <input
              type="number"
              required
              min="0.01"
              step="0.01"
              value={subscriptionCost}
              onChange={(e) => setSubscriptionCost(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Billing Cycle *</label>
            <select
              value={billingCycle}
              onChange={(e) => setBillingCycle(e.target.value as BillingCycle)}
              className="input-field"
            >
              {BILLING_CYCLES.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-text">Subscription Status *</label>
            <select
              value={subscriptionStatus}
              onChange={(e) => setSubscriptionStatus(e.target.value as SubscriptionStatus)}
              className="input-field"
            >
              {SUBSCRIPTION_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-text">Start Date *</label>
            <input
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Next Renewal Date *</label>
            <input
              type="date"
              required
              value={nextRenewalDate}
              onChange={(e) => setNextRenewalDate(e.target.value)}
              className="input-field"
            />
          </div>
          <div className="flex items-end pb-2">
            <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={autoRenewal}
                onChange={(e) => setAutoRenewal(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              Auto-Renewal Enabled
            </label>
          </div>
          <div>
            <label className="label-text">Purchased Licenses *</label>
            <input
              type="number"
              required
              min="1"
              step="1"
              value={totalLicenses}
              onChange={(e) => setTotalLicenses(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Used Licenses *</label>
            <input
              type="number"
              required
              min="0"
              step="1"
              value={usedLicenses}
              onChange={(e) => setUsedLicenses(e.target.value)}
              className="input-field"
            />
          </div>
        </div>

        <div>
          <label className="label-text">Additional Notes</label>
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="input-field"
          />
        </div>
        </fieldset>

        <div className="flex justify-end">
          {canManage ? (
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          ) : (
            <span className="text-xs text-slate-500">Read-only viewer access</span>
          )}
        </div>
      </form>

      {/* Renewal History */}
      <section className="card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
          <History className="h-4 w-4 text-indigo-600" />
          <h2 className="text-base font-semibold text-slate-900">Renewal History</h2>
        </div>
        {history.length === 0 ? (
          <p className="p-6 text-sm text-slate-500 text-center">No renewal history recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-2.5 text-left font-medium">Previous Renewal</th>
                  <th className="px-4 py-2.5 text-left font-medium">New Renewal</th>
                  <th className="px-4 py-2.5 text-left font-medium">Cycle</th>
                  <th className="px-4 py-2.5 text-right font-medium">Cost at Renewal</th>
                  <th className="px-4 py-2.5 text-left font-medium">Renewed By</th>
                  <th className="px-4 py-2.5 text-right font-medium">Recorded At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 text-slate-600 tabular-nums whitespace-nowrap">
                      {formatDate(item.previous_renewal_date)}
                    </td>
                    <td className="px-4 py-3 font-medium text-emerald-700 tabular-nums whitespace-nowrap">
                      {formatDate(item.new_renewal_date)}
                    </td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                      {item.billing_cycle}
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-slate-900 tabular-nums whitespace-nowrap">
                      {formatINR(item.cost_at_renewal)}
                    </td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                      {item.renewed_by_name || 'System'}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-500 whitespace-nowrap">
                      {new Date(item.created_at).toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={confirmRenewOpen}
        title="Renew Subscription"
        message={`Advance the next renewal date for "${sub.subscription_name}" (${sub.billing_cycle}) from ${formatDate(sub.next_renewal_date)} and record it in renewal history?`}
        confirmLabel="Confirm Renewal"
        loading={renewing}
        onConfirm={handleRenew}
        onCancel={() => setConfirmRenewOpen(false)}
      />
    </div>
  )
}
