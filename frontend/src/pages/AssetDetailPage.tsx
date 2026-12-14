import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Copy, Download, History, QrCode, UserCheck, UserMinus } from 'lucide-react'
import { assetsApi, employeesApi } from '../api/client'
import { useAuth } from '../components/AuthContext'
import { useToast } from '../components/ToastContext'
import { ErrorBanner, LoadingState, PageHeader, StatusBadge, DueSoonBadge } from '../components/UI'
import {
  ASSET_CATEGORIES,
  ASSET_STATUSES,
  type Asset,
  type AssetAssignmentHistoryItem,
  type AssetCategory,
  type AssetStatus,
  type Employee,
} from '../types'
import { daysUntilDateIST, extractApiError, formatDate, formatINR } from '../utils/format'

export function AssetDetailPage() {
  const { id } = useParams<{ id: string }>()
  const assetId = Number(id)
  const { showSuccess, showError } = useToast()
  const { canManage } = useAuth()

  const [asset, setAsset] = useState<Asset | null>(null)
  const [activeEmployees, setActiveEmployees] = useState<Employee[]>([])
  const [history, setHistory] = useState<AssetAssignmentHistoryItem[]>([])
  const [qrUrl, setQrUrl] = useState<string | null>(null)
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [assigning, setAssigning] = useState(false)

  // Editable form fields
  const [assetName, setAssetName] = useState('')
  const [assetCode, setAssetCode] = useState('')
  const [assetCategory, setAssetCategory] = useState<AssetCategory>('Laptop')
  const [brand, setBrand] = useState('')
  const [model, setModel] = useState('')
  const [serialNumber, setSerialNumber] = useState('')
  const [purchaseDate, setPurchaseDate] = useState('')
  const [purchasePrice, setPurchasePrice] = useState('')
  const [warrantyExpiryDate, setWarrantyExpiryDate] = useState('')
  const [assetStatus, setAssetStatus] = useState<AssetStatus>('Available')
  const [notes, setNotes] = useState('')

  const syncForm = (data: Asset) => {
    setAssetName(data.asset_name)
    setAssetCode(data.asset_code)
    setAssetCategory(data.asset_category)
    setBrand(data.brand)
    setModel(data.model)
    setSerialNumber(data.serial_number)
    setPurchaseDate(data.purchase_date)
    setPurchasePrice(String(data.purchase_price))
    setWarrantyExpiryDate(data.warranty_expiry_date)
    setAssetStatus(data.asset_status)
    setNotes(data.notes || '')
  }

  const loadData = useCallback(async () => {
    if (!Number.isFinite(assetId)) {
      setError('Invalid asset ID.')
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const [assetData, empData, histData, qrBlob] = await Promise.all([
        assetsApi.get(assetId),
        employeesApi.list({ status: 'Active' }),
        assetsApi.history(assetId),
        assetsApi.qrCodeBlob(assetId),
      ])
      setAsset(assetData)
      setActiveEmployees(empData)
      setHistory(histData)
      setQrUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev)
        return URL.createObjectURL(qrBlob)
      })
      syncForm(assetData)
    } catch (err) {
      setError(extractApiError(err))
    } finally {
      setLoading(false)
    }
  }, [assetId])

  useEffect(() => {
    loadData()
  }, [loadData])

  useEffect(() => {
    return () => {
      if (qrUrl) URL.revokeObjectURL(qrUrl)
    }
  }, [qrUrl])

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    const price = Number(purchasePrice)
    if (!Number.isFinite(price) || price <= 0) {
      showError('Purchase price must be greater than zero.')
      return
    }
    if (warrantyExpiryDate < purchaseDate) {
      showError('Warranty expiry date cannot be earlier than the purchase date.')
      return
    }
    setSaving(true)
    try {
      const updated = await assetsApi.update(assetId, {
        asset_code: assetCode,
        asset_name: assetName,
        asset_category: assetCategory,
        brand,
        model,
        serial_number: serialNumber,
        purchase_date: purchaseDate,
        purchase_price: price,
        warranty_expiry_date: warrantyExpiryDate,
        asset_status: assetStatus,
        notes: notes || null,
      })
      setAsset(updated)
      syncForm(updated)
      assetsApi.history(assetId).then(setHistory).catch(() => {})
      showSuccess('Asset details updated successfully.')
    } catch (err) {
      showError(extractApiError(err))
    } finally {
      setSaving(false)
    }
  }

  const handleAssign = async () => {
    if (!selectedEmployeeId) {
      showError('Select an active employee to assign this asset.')
      return
    }
    setAssigning(true)
    try {
      const updated = await assetsApi.assign(assetId, Number(selectedEmployeeId))
      setAsset(updated)
      syncForm(updated)
      setSelectedEmployeeId('')
      assetsApi.history(assetId).then(setHistory).catch(() => {})
      showSuccess(`Asset assigned to ${updated.assigned_employee?.employee_name}.`)
    } catch (err) {
      showError(extractApiError(err))
    } finally {
      setAssigning(false)
    }
  }

  const handleUnassign = async () => {
    setAssigning(true)
    try {
      const updated = await assetsApi.unassign(assetId)
      setAsset(updated)
      syncForm(updated)
      assetsApi.history(assetId).then(setHistory).catch(() => {})
      showSuccess('Asset unassigned and marked as Available.')
    } catch (err) {
      showError(extractApiError(err))
    } finally {
      setAssigning(false)
    }
  }

  if (loading) return <LoadingState label="Loading asset details..." />
  if (error || !asset) return <ErrorBanner message={error || 'Asset not found.'} onRetry={loadData} />

  const canAssign = asset.asset_status === 'Available' && !asset.assigned_employee

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/assets"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 mb-3"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to IT Assets
        </Link>
        <PageHeader
          title={asset.asset_name}
          description={`${asset.asset_code} · ${asset.brand} ${asset.model} · Serial: ${asset.serial_number}`}
          actions={<StatusBadge status={asset.asset_status} />}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Edit Form */}
        <form onSubmit={handleSave} className="card p-6 lg:col-span-2 space-y-5">
          <h2 className="text-base font-semibold text-slate-900">Asset Information</h2>
          <fieldset disabled={!canManage} className="space-y-5 disabled:opacity-90">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label-text">Asset ID *</label>
              <input
                type="text"
                required
                value={assetCode}
                onChange={(e) => setAssetCode(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Asset Name *</label>
              <input
                type="text"
                required
                value={assetName}
                onChange={(e) => setAssetName(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Category *</label>
              <select
                value={assetCategory}
                onChange={(e) => setAssetCategory(e.target.value as AssetCategory)}
                className="input-field"
              >
                {ASSET_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">Status</label>
              <select
                value={assetStatus}
                onChange={(e) => setAssetStatus(e.target.value as AssetStatus)}
                className="input-field"
              >
                {ASSET_STATUSES.map((s) => (
                  <option key={s} value={s} disabled={s === 'Assigned' && !asset.assigned_employee}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">Brand *</label>
              <input
                type="text"
                required
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Model *</label>
              <input
                type="text"
                required
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Serial Number *</label>
              <input
                type="text"
                required
                value={serialNumber}
                onChange={(e) => setSerialNumber(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Purchase Price (INR) *</label>
              <input
                type="number"
                required
                min="0.01"
                step="0.01"
                value={purchasePrice}
                onChange={(e) => setPurchasePrice(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Purchase Date *</label>
              <input
                type="date"
                required
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Warranty Expiry Date *</label>
              <input
                type="date"
                required
                value={warrantyExpiryDate}
                onChange={(e) => setWarrantyExpiryDate(e.target.value)}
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

        {/* Right Sidebar: Assignment, QR Code & Summary */}
        <div className="space-y-6">
          <div className="card p-5 space-y-4">
            <div className="flex items-center gap-2">
              <QrCode className="h-4 w-4 text-indigo-600" />
              <h2 className="text-base font-semibold text-slate-900">Asset QR Code</h2>
            </div>
            {qrUrl ? (
              <div className="flex flex-col items-center gap-3">
                <img
                  src={qrUrl}
                  alt={`QR Code for ${asset.asset_code}`}
                  className="w-40 h-40 rounded-lg border border-slate-200 bg-white p-1"
                />
                <a
                  href={qrUrl}
                  download={`${asset.asset_code}_qr.png`}
                  className="btn-secondary w-full text-xs"
                >
                  <Download className="h-3.5 w-3.5" /> Download QR PNG
                </a>
              </div>
            ) : (
              <p className="text-xs text-slate-500">QR preview unavailable.</p>
            )}
          </div>
          <div className="card p-5 space-y-4">
            <h2 className="text-base font-semibold text-slate-900">Employee Assignment</h2>
            {asset.assigned_employee ? (
              <div className="space-y-4">
                <div className="rounded-lg bg-indigo-50 border border-indigo-100 p-4">
                  <p className="text-xs font-medium text-indigo-700 uppercase tracking-wide">
                    Currently Assigned To
                  </p>
                  <p className="text-sm font-semibold text-slate-900 mt-1">
                    {asset.assigned_employee.employee_name}
                  </p>
                  <p className="text-xs text-slate-600">
                    {asset.assigned_employee.employee_id} · {asset.assigned_employee.department}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">{asset.assigned_employee.email}</p>
                </div>
                {canManage && (
                  <button
                    type="button"
                    onClick={handleUnassign}
                    disabled={assigning}
                    className="btn-danger w-full"
                  >
                    <UserMinus className="h-4 w-4" />
                    {assigning ? 'Unassigning...' : 'Unassign Employee'}
                  </button>
                )}
              </div>
            ) : canAssign && canManage ? (
              <div className="space-y-3">
                <p className="text-xs text-slate-500">
                  Assign this available asset to an active employee.
                </p>
                <select
                  value={selectedEmployeeId}
                  onChange={(e) => setSelectedEmployeeId(e.target.value)}
                  className="input-field"
                >
                  <option value="">Select active employee...</option>
                  {activeEmployees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.employee_name} ({emp.department})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleAssign}
                  disabled={assigning || !selectedEmployeeId}
                  className="btn-primary w-full"
                >
                  <UserCheck className="h-4 w-4" />
                  {assigning ? 'Assigning...' : 'Assign Asset'}
                </button>
              </div>
            ) : (
              <div className="rounded-lg bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-800">
                Assets with status <strong>{asset.asset_status}</strong> cannot be assigned. Change
                the status to <strong>Available</strong> first to enable assignment.
              </div>
            )}
          </div>

          <div className="card p-5 space-y-2.5 text-sm">
            <h2 className="text-base font-semibold text-slate-900 mb-2">Quick Snapshot</h2>
            <div className="flex justify-between items-center gap-2">
              <span className="text-slate-500">Asset ID</span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(asset.asset_code)
                  showSuccess(`Copied ${asset.asset_code}`)
                }}
                className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-slate-800 hover:text-indigo-600"
                title="Copy Asset ID"
              >
                {asset.asset_code}
                <Copy className="h-3 w-3 text-slate-400" />
              </button>
            </div>
            <div className="flex justify-between items-center gap-2">
              <span className="text-slate-500">Serial Number</span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(asset.serial_number)
                  showSuccess(`Copied ${asset.serial_number}`)
                }}
                className="inline-flex items-center gap-1.5 font-mono text-xs text-slate-800 hover:text-indigo-600"
                title="Copy Serial Number"
              >
                {asset.serial_number}
                <Copy className="h-3 w-3 text-slate-400" />
              </button>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Purchase Price</span>
              <span className="font-medium text-slate-900 tabular-nums">
                {formatINR(asset.purchase_price)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Purchase Date</span>
              <span className="text-slate-900 tabular-nums">{formatDate(asset.purchase_date)}</span>
            </div>
            <div className="flex justify-between items-center gap-2">
              <span className="text-slate-500">Warranty Expiry</span>
              <div className="flex items-center gap-2 tabular-nums">
                <span className="text-slate-900">{formatDate(asset.warranty_expiry_date)}</span>
                {asset.asset_status !== 'Retired' &&
                  (() => {
                    const days = daysUntilDateIST(asset.warranty_expiry_date)
                    return days !== null && days <= 30 ? (
                      <DueSoonBadge days={days} kind="warranty" />
                    ) : null
                  })()}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Assignment History Timeline */}
      <section className="card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
          <History className="h-4 w-4 text-indigo-600" />
          <h2 className="text-base font-semibold text-slate-900">Assignment History</h2>
        </div>
        {history.length === 0 ? (
          <p className="p-6 text-sm text-slate-500 text-center">No assignment history recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-2.5 text-left font-medium">Action</th>
                  <th className="px-4 py-2.5 text-left font-medium">Employee</th>
                  <th className="px-4 py-2.5 text-left font-medium">Performed By</th>
                  <th className="px-4 py-2.5 text-left font-medium">Notes</th>
                  <th className="px-4 py-2.5 text-right font-medium">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 whitespace-nowrap">
                      <StatusBadge status={item.action} />
                    </td>
                    <td className="px-4 py-3 text-slate-800 whitespace-nowrap">
                      {item.employee_name
                        ? `${item.employee_name} (${item.employee_code})`
                        : '—'}
                    </td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                      {item.performed_by_name || 'System'}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{item.notes || '—'}</td>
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
    </div>
  )
}
