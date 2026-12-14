import type { ReactNode } from 'react'
import { AlertCircle, AlertTriangle, Clock, Inbox, Loader2 } from 'lucide-react'

const BADGE_STYLES: Record<string, { badge: string; dot: string }> = {
  // Employee
  Active: {
    badge: 'bg-emerald-50/90 text-emerald-700 border-emerald-200/80',
    dot: 'bg-emerald-500',
  },
  Inactive: {
    badge: 'bg-slate-100 text-slate-600 border-slate-200',
    dot: 'bg-slate-400',
  },
  // Asset
  Available: {
    badge: 'bg-emerald-50/90 text-emerald-700 border-emerald-200/80',
    dot: 'bg-emerald-500',
  },
  Assigned: {
    badge: 'bg-indigo-50/90 text-indigo-700 border-indigo-200/80',
    dot: 'bg-indigo-500',
  },
  Unassigned: {
    badge: 'bg-slate-100 text-slate-700 border-slate-200',
    dot: 'bg-slate-400',
  },
  'Under Maintenance': {
    badge: 'bg-amber-50/90 text-amber-800 border-amber-200/80',
    dot: 'bg-amber-500',
  },
  Retired: {
    badge: 'bg-slate-100 text-slate-600 border-slate-200',
    dot: 'bg-slate-400',
  },
  // Subscription
  Expired: {
    badge: 'bg-amber-50/90 text-amber-800 border-amber-200/80',
    dot: 'bg-amber-500',
  },
  Cancelled: {
    badge: 'bg-rose-50/90 text-rose-700 border-rose-200/80',
    dot: 'bg-rose-500',
  },
}

export function StatusBadge({ status }: { status: string }) {
  const style = BADGE_STYLES[status] ?? {
    badge: 'bg-slate-100 text-slate-700 border-slate-200',
    dot: 'bg-slate-400',
  }
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap shadow-[0_1px_1px_rgba(0,0,0,0.02)] ${style.badge}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {status}
    </span>
  )
}

export function DueSoonBadge({
  days,
  kind = 'renewal',
}: {
  days: number
  kind?: 'renewal' | 'warranty'
}) {
  if (days < 0) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-medium text-rose-700 tabular-nums whitespace-nowrap">
        <Clock className="h-3 w-3" />
        {kind === 'warranty' ? 'Expired' : 'Overdue'}
      </span>
    )
  }

  if (days <= 7) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 tabular-nums whitespace-nowrap">
        <span className="relative flex h-1.5 w-1.5">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-rose-500" />
        </span>
        {days === 0 ? (kind === 'warranty' ? 'Expires today' : 'Due today') : `Due in ${days}d`}
      </span>
    )
  }

  if (days <= 30) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-800 tabular-nums whitespace-nowrap">
        <Clock className="h-3 w-3" />
        Due in {days}d
      </span>
    )
  }

  return null
}

export function UnderutilizedBadge({ percent }: { percent?: number | string }) {
  const numeric = typeof percent === 'string' ? parseFloat(percent) : percent
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full border border-amber-300/80 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 tabular-nums whitespace-nowrap"
      title="License utilization is below 50%"
    >
      <AlertTriangle className="h-3 w-3 text-amber-600" />
      {numeric !== undefined && Number.isFinite(numeric)
        ? `Low (${numeric.toFixed(0)}%)`
        : '<50% Used'}
    </span>
  )
}

export function AvatarInitials({ name }: { name: string }) {
  const parts = name.trim().split(/\s+/)
  const initials =
    parts.length >= 2
      ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
      : name.slice(0, 2).toUpperCase()
  return (
    <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-[11px] font-semibold text-white shadow-sm shrink-0">
      {initials}
    </span>
  )
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string
  description?: string
  actions?: ReactNode
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between mb-6 animate-enter">
      <div className="min-w-0">
        <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-slate-900">
          {title}
        </h1>
        {description && <p className="text-sm text-slate-500 mt-1 leading-relaxed">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>}
    </div>
  )
}

export function LoadingState({ label = 'Loading data...' }: { label?: string }) {
  return (
    <div className="card flex flex-col items-center justify-center py-20 text-slate-500 gap-3 animate-enter">
      <div className="rounded-2xl bg-indigo-50 p-3">
        <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
      </div>
      <p className="text-sm font-medium text-slate-600">{label}</p>
    </div>
  )
}

export function ErrorBanner({
  message,
  onRetry,
}: {
  message: string
  onRetry?: () => void
}) {
  return (
    <div className="rounded-2xl border border-rose-200 bg-rose-50/90 p-4 text-sm text-rose-800 flex items-center justify-between gap-4 shadow-sm">
      <div className="flex items-center gap-2.5">
        <AlertCircle className="h-5 w-5 text-rose-600 shrink-0" />
        <span className="font-medium">{message}</span>
      </div>
      {onRetry && (
        <button onClick={onRetry} className="btn-secondary !py-1.5 !px-3 !text-xs">
          Retry
        </button>
      )}
    </div>
  )
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="card flex flex-col items-center justify-center py-16 px-6 text-center animate-enter">
      <div className="rounded-2xl bg-slate-100 p-3.5 mb-3.5">
        <Inbox className="h-6 w-6 text-slate-400" />
      </div>
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      <p className="text-sm text-slate-500 mt-1 max-w-sm">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
