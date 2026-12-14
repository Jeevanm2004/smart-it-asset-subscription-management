export function formatINR(
  value: number | string | null | undefined,
  maximumFractionDigits = 0
): string {
  const numeric = typeof value === 'string' ? parseFloat(value) : Number(value ?? 0)
  if (!Number.isFinite(numeric)) return '₹0'
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits,
    minimumFractionDigits: maximumFractionDigits > 0 ? 2 : 0,
  }).format(numeric)
}

export function formatINRAxis(value: number): string {
  if (!Number.isFinite(value)) return '₹0'
  if (Math.abs(value) >= 100000) {
    return `₹${(value / 100000).toFixed(1).replace(/\.0$/, '')}L`
  }
  if (Math.abs(value) >= 1000) {
    return `₹${Math.round(value / 1000)}k`
  }
  return `₹${Math.round(value)}`
}

export function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '—'
  const parsed = new Date(`${dateStr.slice(0, 10)}T00:00:00`)
  if (Number.isNaN(parsed.getTime())) return dateStr
  return parsed.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

export function daysUntilDateIST(dateStr: string | null | undefined): number | null {
  if (!dateStr) return null
  const todayStr = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
  const todayMs = Date.parse(`${todayStr}T00:00:00Z`)
  const targetMs = Date.parse(`${dateStr.slice(0, 10)}T00:00:00Z`)
  if (Number.isNaN(todayMs) || Number.isNaN(targetMs)) return null
  return Math.round((targetMs - todayMs) / (1000 * 60 * 60 * 24))
}

export function extractApiError(err: unknown): string {
  if (err && typeof err === 'object' && 'response' in err) {
    const response = (err as { response?: { data?: { detail?: unknown } } }).response
    const detail = response?.data?.detail
    if (typeof detail === 'string') return detail
    if (Array.isArray(detail) && detail.length > 0) {
      const first = detail[0] as { msg?: string; loc?: string[] }
      if (first?.msg) {
        const field = first.loc?.slice(1).join('.')
        return field ? `${field}: ${first.msg}` : first.msg
      }
    }
  }
  if (err instanceof Error) return err.message
  return 'Something went wrong. Please try again.'
}
