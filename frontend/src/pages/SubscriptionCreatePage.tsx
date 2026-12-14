import { useMemo, useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { subscriptionsApi } from '../api/client'
import { useAuth } from '../components/AuthContext'
import { useToast } from '../components/ToastContext'
import { PageHeader } from '../components/UI'
import {
  BILLING_CYCLES,
  SUBSCRIPTION_CATEGORIES,
  SUBSCRIPTION_STATUSES,
  type BillingCycle,
  type SubscriptionCategory,
  type SubscriptionStatus,
} from '../types'
import { extractApiError, formatINR } from '../utils/format'

const MONTHLY_DIVISORS: Record<BillingCycle, number> = {
  Monthly: 1,
  Quarterly: 3,
  'Half-Yearly': 6,
  Yearly: 12,
}

export function SubscriptionCreatePage() {
  const navigate = useNavigate()
  const { canManage } = useAuth()
  const { showSuccess, showError } = useToast()

  if (!canManage) {
    return <Navigate to="/subscriptions" replace />
  }

  const [subscriptionName, setSubscriptionName] = useState('')
  const [serviceProvider, setServiceProvider] = useState('')
  const [subscriptionCategory, setSubscriptionCategory] =
    useState<SubscriptionCategory>('Productivity Software')
  const [subscriptionCost, setSubscriptionCost] = useState('')
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('Monthly')
  const [startDate, setStartDate] = useState('')
  const [nextRenewalDate, setNextRenewalDate] = useState('')
  const [totalLicenses, setTotalLicenses] = useState('10')
  const [usedLicenses, setUsedLicenses] = useState('0')
  const [subscriptionStatus, setSubscriptionStatus] = useState<SubscriptionStatus>('Active')
  const [autoRenewal, setAutoRenewal] = useState(true)
  const [notes, setNotes] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const preview = useMemo(() => {
    const cost = Number(subscriptionCost) || 0
    const total = Number(totalLicenses) || 0
    const used = Number(usedLicenses) || 0
    const monthly = cost / MONTHLY_DIVISORS[billingCycle]
    const annual = monthly * 12
    const util = total > 0 ? (used / total) * 100 : 0
    return { monthly, annual, util }
  }, [subscriptionCost, billingCycle, totalLicenses, usedLicenses])

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setFormError(null)

    const cost = Number(subscriptionCost)
    const total = Number(totalLicenses)
    const used = Number(usedLicenses)

    if (!Number.isFinite(cost) || cost <= 0) {
      setFormError('Subscription cost must be greater than zero.')
      return
    }
    if (!Number.isInteger(total) || total <= 0) {
      setFormError('Number of licenses must be greater than zero.')
      return
    }
    if (!Number.isInteger(used) || used < 0 || used > total) {
      setFormError('Used licenses must be between 0 and total purchased licenses.')
      return
    }
    if (nextRenewalDate < startDate) {
      setFormError('Next renewal date cannot be earlier than the subscription start date.')
      return
    }

    setSubmitting(true)
    try {
      const created = await subscriptionsApi.create({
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
        notes: notes || undefined,
      })
      showSuccess(`Subscription "${created.subscription_name}" created successfully.`)
      navigate(`/subscriptions/${created.id}`)
    } catch (err) {
      const msg = extractApiError(err)
      setFormError(msg)
      showError(msg)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <Link
          to="/subscriptions"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 mb-3"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Subscriptions
        </Link>
        <PageHeader
          title="Add New Subscription"
          description="Register a recurring software, cloud, API, or domain subscription in INR."
        />
      </div>

      <form onSubmit={handleSubmit} className="card p-6 space-y-5">
        {formError && (
          <div className="rounded-lg bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
            {formError}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="label-text">Subscription Name *</label>
            <input
              type="text"
              required
              placeholder="e.g., Notion Team"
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
              placeholder="e.g., Notion Labs"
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
            <label className="label-text">Status</label>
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
            <label className="label-text">Subscription Cost (INR) *</label>
            <input
              type="number"
              required
              min="0.01"
              step="0.01"
              placeholder="e.g., 10000"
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
            <label className="label-text">Subscription Start Date *</label>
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

        {/* Live Calculation Preview */}
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 grid grid-cols-3 gap-4 text-center tabular-nums">
          <div>
            <p className="text-xs text-slate-500">Monthly Equivalent</p>
            <p className="text-sm font-semibold text-slate-900 mt-0.5">
              {formatINR(preview.monthly, 2)}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Annual Equivalent</p>
            <p className="text-sm font-semibold text-slate-900 mt-0.5">
              {formatINR(preview.annual, 2)}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">License Utilization</p>
            <p
              className={`text-sm font-semibold mt-0.5 ${
                preview.util < 50 ? 'text-amber-700' : 'text-emerald-700'
              }`}
            >
              {preview.util.toFixed(0)}%
            </p>
          </div>
        </div>

        <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={autoRenewal}
            onChange={(e) => setAutoRenewal(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          Auto-renewal enabled (informational setting)
        </label>

        <div>
          <label className="label-text">Additional Notes</label>
          <textarea
            rows={3}
            placeholder="Optional billing owner, contract terms, or optimization notes..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="input-field"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <Link to="/subscriptions" className="btn-secondary">
            Cancel
          </Link>
          <button type="submit" disabled={submitting} className="btn-primary">
            {submitting ? 'Creating...' : 'Create Subscription'}
          </button>
        </div>
      </form>
    </div>
  )
}
