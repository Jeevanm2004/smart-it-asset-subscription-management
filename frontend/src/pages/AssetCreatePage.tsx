import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { assetsApi } from '../api/client'
import { useAuth } from '../components/AuthContext'
import { useToast } from '../components/ToastContext'
import { PageHeader } from '../components/UI'
import { ASSET_CATEGORIES, type AssetCategory } from '../types'
import { extractApiError } from '../utils/format'

export function AssetCreatePage() {
  const navigate = useNavigate()
  const { canManage } = useAuth()
  const { showSuccess, showError } = useToast()

  if (!canManage) {
    return <Navigate to="/assets" replace />
  }

  const [assetCode, setAssetCode] = useState('')
  const [assetName, setAssetName] = useState('')
  const [assetCategory, setAssetCategory] = useState<AssetCategory>('Laptop')
  const [brand, setBrand] = useState('')
  const [model, setModel] = useState('')
  const [serialNumber, setSerialNumber] = useState('')
  const [purchaseDate, setPurchaseDate] = useState('')
  const [purchasePrice, setPurchasePrice] = useState('')
  const [warrantyExpiryDate, setWarrantyExpiryDate] = useState('')
  const [notes, setNotes] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setFormError(null)

    const price = Number(purchasePrice)
    if (!Number.isFinite(price) || price <= 0) {
      setFormError('Purchase price must be greater than zero.')
      return
    }
    if (warrantyExpiryDate < purchaseDate) {
      setFormError('Warranty expiry date cannot be earlier than the purchase date.')
      return
    }

    setSubmitting(true)
    try {
      const created = await assetsApi.create({
        asset_code: assetCode,
        asset_name: assetName,
        asset_category: assetCategory,
        brand,
        model,
        serial_number: serialNumber,
        purchase_date: purchaseDate,
        purchase_price: price,
        warranty_expiry_date: warrantyExpiryDate,
        notes: notes || undefined,
      })
      showSuccess(`Asset "${created.asset_name}" registered as Available.`)
      navigate(`/assets/${created.id}`)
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
          to="/assets"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 mb-3"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to IT Assets
        </Link>
        <PageHeader
          title="Register New IT Asset"
          description="Newly registered assets are automatically created with an Available status."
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
            <label className="label-text">Asset ID (Unique) *</label>
            <input
              type="text"
              required
              placeholder="e.g., AST-2013"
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
              placeholder="e.g., MacBook Air 15&quot; M3"
              value={assetName}
              onChange={(e) => setAssetName(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Asset Category *</label>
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
            <label className="label-text">Brand *</label>
            <input
              type="text"
              required
              placeholder="e.g., Apple"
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
              placeholder="e.g., A3114"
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
              placeholder="e.g., SN-MBA-901234"
              value={serialNumber}
              onChange={(e) => setSerialNumber(e.target.value)}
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
            <label className="label-text">Purchase Price (INR) *</label>
            <input
              type="number"
              required
              min="0.01"
              step="0.01"
              placeholder="e.g., 134900"
              value={purchasePrice}
              onChange={(e) => setPurchasePrice(e.target.value)}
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
          <div>
            <label className="label-text">Initial Status</label>
            <input type="text" value="Available" disabled className="input-field" />
          </div>
        </div>

        <div>
          <label className="label-text">Additional Notes</label>
          <textarea
            rows={3}
            placeholder="Optional purchase invoice reference, specs, or condition notes..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="input-field"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <Link to="/assets" className="btn-secondary">
            Cancel
          </Link>
          <button type="submit" disabled={submitting} className="btn-primary">
            {submitting ? 'Registering...' : 'Register Asset'}
          </button>
        </div>
      </form>
    </div>
  )
}
