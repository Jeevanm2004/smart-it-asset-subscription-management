import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Download, Plus, RotateCcw, Search, X } from 'lucide-react'
import { assetsApi, downloadAuthenticatedBlob, employeesApi } from '../api/client'
import { useAuth } from '../components/AuthContext'
import { useToast } from '../components/ToastContext'
import {
  DueSoonBadge,
  EmptyState,
  ErrorBanner,
  LoadingState,
  PageHeader,
  StatusBadge,
} from '../components/UI'
import {
  ASSET_CATEGORIES,
  ASSET_STATUSES,
  type Asset,
  type AssetCategory,
  type AssetStatus,
  type Employee,
} from '../types'
import { daysUntilDateIST, extractApiError, formatDate, formatINR } from '../utils/format'

export function AssetListPage() {
  const { canManage } = useAuth()
  const { showError } = useToast()
  const [searchParams, setSearchParams] = useSearchParams()
  const [assets, setAssets] = useState<Asset[]>([])
  const [employees, setEmployees] = useState<Employee[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [search, setSearch] = useState('')
  const [category, setCategory] = useState<AssetCategory | ''>('')
  const [status, setStatus] = useState<AssetStatus | ''>(
    (searchParams.get('status') as AssetStatus | null) || ''
  )
  const [employeeId, setEmployeeId] = useState(searchParams.get('employee') || '')
  const [sortBy, setSortBy] = useState<'created_at' | 'purchase_price' | 'purchase_date'>(
    'created_at'
  )
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc')

  useEffect(() => {
    setStatus((searchParams.get('status') as AssetStatus | null) || '')
    setEmployeeId(searchParams.get('employee') || '')
  }, [searchParams])

  const hasActiveFilters = Boolean(search || category || status || employeeId)
  const clearFilters = () => {
    setSearch('')
    setCategory('')
    setStatus('')
    setEmployeeId('')
    setSortBy('created_at')
    setSortOrder('desc')
    setSearchParams({})
  }

  useEffect(() => {
    employeesApi
      .list()
      .then(setEmployees)
      .catch(() => {})
  }, [])

  const fetchAssets = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await assetsApi.list({
        category,
        status,
        assigned_employee_id: employeeId || undefined,
        search: search || undefined,
        sort_by: sortBy,
        sort_order: sortOrder,
      })
      setAssets(data)
    } catch (err) {
      setError(extractApiError(err))
    } finally {
      setLoading(false)
    }
  }, [category, status, employeeId, search, sortBy, sortOrder])

  useEffect(() => {
    const timer = window.setTimeout(fetchAssets, 200)
    return () => window.clearTimeout(timer)
  }, [fetchAssets])

  return (
    <div className="space-y-6">
      <PageHeader
        title="IT Assets"
        description="Centralized inventory of company-owned hardware, warranties, and employee assignments."
        actions={
          <>
            <button
              onClick={() =>
                downloadAuthenticatedBlob('/export/assets.csv', 'it_assets.csv').catch((err) =>
                  showError(extractApiError(err))
                )
              }
              className="btn-secondary"
            >
              <Download className="h-4 w-4" /> Export CSV
            </button>
            {canManage && (
              <Link to="/assets/new" className="btn-primary">
                <Plus className="h-4 w-4" /> Register Asset
              </Link>
            )}
          </>
        }
      />

      {/* Search, Filters & Sort */}
      <div className="card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Search name, asset ID, or serial number..."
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
          onChange={(e) => setCategory(e.target.value as AssetCategory | '')}
          className="input-field"
        >
          <option value="">All Categories</option>
          {ASSET_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as AssetStatus | '')}
          className="input-field"
        >
          <option value="">All Statuses</option>
          {ASSET_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select
          value={employeeId}
          onChange={(e) => setEmployeeId(e.target.value)}
          className="input-field"
        >
          <option value="">All Employees</option>
          {employees.map((emp) => (
            <option key={emp.id} value={emp.id}>
              {emp.employee_name}
            </option>
          ))}
        </select>
        <div className="flex items-center gap-2 lg:col-span-2">
          <label className="text-xs font-medium text-slate-500 whitespace-nowrap">Sort by:</label>
          <select
            value={`${sortBy}:${sortOrder}`}
            onChange={(e) => {
              const [field, order] = e.target.value.split(':') as [
                'created_at' | 'purchase_price' | 'purchase_date',
                'asc' | 'desc',
              ]
              setSortBy(field)
              setSortOrder(order)
            }}
            className="input-field"
          >
            <option value="created_at:desc">Recently Added</option>
            <option value="purchase_price:desc">Purchase Price (High to Low)</option>
            <option value="purchase_price:asc">Purchase Price (Low to High)</option>
            <option value="purchase_date:desc">Purchase Date (Newest)</option>
            <option value="purchase_date:asc">Purchase Date (Oldest)</option>
          </select>
        </div>
        <div className="flex items-center justify-between gap-3 sm:col-span-2 lg:col-span-5 pt-2 border-t border-slate-100">
          <span className="text-xs text-slate-500 tabular-nums">
            Showing <strong className="text-slate-800">{assets.length}</strong> asset
            {assets.length === 1 ? '' : 's'}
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

      {/* Assets Table */}
      {loading ? (
        <LoadingState label="Loading IT assets..." />
      ) : error ? (
        <ErrorBanner message={error} onRetry={fetchAssets} />
      ) : assets.length === 0 ? (
        <EmptyState
          title="No IT assets found"
          description="Try changing your search or filters, or register a new IT asset."
          action={
            canManage ? (
              <Link to="/assets/new" className="btn-primary">
                <Plus className="h-4 w-4" /> Register Asset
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
                  <th className="px-3 py-3 text-left font-semibold">Asset ID</th>
                  <th className="px-3 py-3 text-left font-semibold">Asset Name</th>
                  <th className="px-3 py-3 text-left font-semibold">Category</th>
                  <th className="px-3 py-3 text-left font-semibold">Brand</th>
                  <th className="px-3 py-3 text-right font-semibold">Price</th>
                  <th className="px-3 py-3 text-left font-semibold">Assigned To</th>
                  <th className="px-3 py-3 text-left font-semibold">Warranty Expiry</th>
                  <th className="px-3 py-3 text-left font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {assets.map((asset) => (
                  <tr key={asset.id} className="hover:bg-indigo-50/30 transition-colors">
                    <td className="px-3 py-3 font-mono text-xs whitespace-nowrap">
                      <Link
                        to={`/assets/${asset.id}`}
                        className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-indigo-700 font-semibold hover:bg-indigo-100 transition-colors"
                      >
                        {asset.asset_code}
                      </Link>
                    </td>
                    <td className="px-3 py-3">
                      <Link
                        to={`/assets/${asset.id}`}
                        className="font-medium text-slate-900 hover:text-indigo-600"
                      >
                        {asset.asset_name}
                      </Link>
                    </td>
                    <td className="px-3 py-3 text-slate-600">{asset.asset_category}</td>
                    <td className="px-3 py-3 text-slate-600 whitespace-nowrap">{asset.brand}</td>
                    <td className="px-3 py-3 text-right font-medium text-slate-900 tabular-nums whitespace-nowrap">
                      {formatINR(asset.purchase_price)}
                    </td>
                    <td className="px-3 py-3 text-slate-700 whitespace-nowrap">
                      {asset.assigned_employee ? (
                        asset.assigned_employee.employee_name
                      ) : (
                        <span className="text-slate-400">Unassigned</span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-slate-600 tabular-nums whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span>{formatDate(asset.warranty_expiry_date)}</span>
                        {asset.asset_status !== 'Retired' &&
                          (() => {
                            const days = daysUntilDateIST(asset.warranty_expiry_date)
                            return days !== null && days <= 30 ? (
                              <DueSoonBadge days={days} kind="warranty" />
                            ) : null
                          })()}
                      </div>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <StatusBadge status={asset.asset_status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
