import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Download, Edit2, Laptop, Plus, RotateCcw, Search, X } from 'lucide-react'
import { downloadAuthenticatedBlob, employeesApi } from '../api/client'
import { useAuth } from '../components/AuthContext'
import { useToast } from '../components/ToastContext'
import {
  AvatarInitials,
  EmptyState,
  ErrorBanner,
  LoadingState,
  PageHeader,
  StatusBadge,
} from '../components/UI'
import type { Employee, EmployeeDetail, EmploymentStatus } from '../types'
import { extractApiError, formatDate } from '../utils/format'

interface FormState {
  employee_id: string
  employee_name: string
  email: string
  department: string
  employment_status: EmploymentStatus
}

const emptyForm: FormState = {
  employee_id: '',
  employee_name: '',
  email: '',
  department: '',
  employment_status: 'Active',
}

export function EmployeesPage() {
  const { showSuccess, showError } = useToast()
  const { isAdmin } = useAuth()
  const [employees, setEmployees] = useState<Employee[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [search, setSearch] = useState('')
  const [departmentFilter, setDepartmentFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState<EmploymentStatus | ''>('')

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Employee | null>(null)
  const [form, setForm] = useState<FormState>(emptyForm)
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const [detailModalOpen, setDetailModalOpen] = useState(false)
  const [selectedEmployeeDetail, setSelectedEmployeeDetail] = useState<EmployeeDetail | null>(null)
  const [loadingDetail, setLoadingDetail] = useState(false)

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setModalOpen(false)
        setDetailModalOpen(false)
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [])

  const hasActiveFilters = Boolean(search || departmentFilter || statusFilter)
  const clearFilters = () => {
    setSearch('')
    setDepartmentFilter('')
    setStatusFilter('')
  }

  const fetchEmployees = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await employeesApi.list({
        department: departmentFilter || undefined,
        status: statusFilter || undefined,
        search: search || undefined,
      })
      setEmployees(data)
    } catch (err) {
      setError(extractApiError(err))
    } finally {
      setLoading(false)
    }
  }, [departmentFilter, statusFilter, search])

  useEffect(() => {
    const timer = window.setTimeout(fetchEmployees, 200)
    return () => window.clearTimeout(timer)
  }, [fetchEmployees])

  const [allDepartments, setAllDepartments] = useState<string[]>([])
  const refreshDepartments = useCallback(() => {
    employeesApi
      .list()
      .then((list) => {
        const unique = Array.from(new Set(list.map((e) => e.department))).sort()
        setAllDepartments(unique)
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    refreshDepartments()
  }, [refreshDepartments])

  const openAssignedAssetsModal = async (emp: Employee) => {
    setDetailModalOpen(true)
    setSelectedEmployeeDetail(null)
    setLoadingDetail(true)
    try {
      const detail = await employeesApi.get(emp.id)
      setSelectedEmployeeDetail(detail)
    } catch (err) {
      showError(extractApiError(err))
      setDetailModalOpen(false)
    } finally {
      setLoadingDetail(false)
    }
  }

  const departments = useMemo(() => {
    const combined = new Set([...allDepartments, ...employees.map((e) => e.department)])
    return Array.from(combined).sort()
  }, [allDepartments, employees])

  const openCreateModal = () => {
    setEditing(null)
    setForm(emptyForm)
    setFormError(null)
    setModalOpen(true)
  }

  const openEditModal = (emp: Employee) => {
    setEditing(emp)
    setForm({
      employee_id: emp.employee_id,
      employee_name: emp.employee_name,
      email: emp.email,
      department: emp.department,
      employment_status: emp.employment_status,
    })
    setFormError(null)
    setModalOpen(true)
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setFormError(null)
    if (!form.employee_id.trim() || !form.employee_name.trim() || !form.email.trim() || !form.department.trim()) {
      setFormError('All fields are required.')
      return
    }
    setSubmitting(true)
    try {
      if (editing) {
        await employeesApi.update(editing.id, form)
        showSuccess(`Employee "${form.employee_name}" updated successfully.`)
      } else {
        await employeesApi.create(form)
        showSuccess(`Employee "${form.employee_name}" added successfully.`)
      }
      setModalOpen(false)
      await fetchEmployees()
      refreshDepartments()
    } catch (err) {
      const msg = extractApiError(err)
      setFormError(msg)
      showError(msg)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Employee Management"
        description="Manage organization employees, departments, and IT asset assignment eligibility."
        actions={
          <>
            <button
              onClick={() =>
                downloadAuthenticatedBlob('/export/employees.csv', 'employees.csv').catch((err) =>
                  showError(extractApiError(err))
                )
              }
              className="btn-secondary"
            >
              <Download className="h-4 w-4" /> Export CSV
            </button>
            {isAdmin && (
              <button onClick={openCreateModal} className="btn-primary">
                <Plus className="h-4 w-4" /> Add Employee
              </button>
            )}
          </>
        }
      />

      {/* Filters */}
      <div className="card p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Search name, ID, or email..."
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
          value={departmentFilter}
          onChange={(e) => setDepartmentFilter(e.target.value)}
          className="input-field"
        >
          <option value="">All Departments</option>
          {departments.map((dept) => (
            <option key={dept} value={dept}>
              {dept}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as EmploymentStatus | '')}
          className="input-field"
        >
          <option value="">All Statuses</option>
          <option value="Active">Active</option>
          <option value="Inactive">Inactive</option>
        </select>
        <div className="flex items-center justify-between gap-3 sm:col-span-3 pt-2 border-t border-slate-100">
          <span className="text-xs text-slate-500 tabular-nums">
            Showing <strong className="text-slate-800">{employees.length}</strong> employee
            {employees.length === 1 ? '' : 's'}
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
        <LoadingState label="Loading employees..." />
      ) : error ? (
        <ErrorBanner message={error} onRetry={fetchEmployees} />
      ) : employees.length === 0 ? (
        <EmptyState
          title="No employees found"
          description="Try adjusting your filters or add a new employee."
          action={
            isAdmin ? (
              <button onClick={openCreateModal} className="btn-primary">
                <Plus className="h-4 w-4" /> Add Employee
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3 text-left font-medium">Employee ID</th>
                  <th className="px-4 py-3 text-left font-medium">Name</th>
                  <th className="px-4 py-3 text-left font-medium">Email</th>
                  <th className="px-4 py-3 text-left font-medium">Department</th>
                  <th className="px-4 py-3 text-center font-medium">Assigned Assets</th>
                  <th className="px-4 py-3 text-left font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {employees.map((emp) => (
                  <tr key={emp.id} className="hover:bg-indigo-50/30 transition-colors">
                    <td className="px-4 py-3.5 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {emp.employee_id}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="flex items-center gap-2.5">
                        <AvatarInitials name={emp.employee_name} />
                        <span className="font-semibold text-slate-900">{emp.employee_name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{emp.email}</td>
                    <td className="px-4 py-3 text-slate-700">{emp.department}</td>
                    <td className="px-4 py-3 text-center tabular-nums">
                      <button
                        type="button"
                        onClick={() => openAssignedAssetsModal(emp)}
                        title="View assigned IT assets"
                        className="inline-flex items-center justify-center gap-1 min-w-[2rem] rounded-full bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 px-2.5 py-0.5 text-xs font-medium text-slate-700 transition-colors"
                      >
                        <Laptop className="h-3 w-3" />
                        {emp.assigned_asset_count}
                      </button>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <StatusBadge status={emp.employment_status} />
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {isAdmin ? (
                        <button
                          onClick={() => openEditModal(emp)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-800"
                        >
                          <Edit2 className="h-3.5 w-3.5" /> Edit
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">Read-only</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create/Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="card w-full max-w-md overflow-hidden shadow-xl animate-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">
                {editing ? 'Update Employee' : 'Create New Employee'}
              </h2>
              <button
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              {formError && (
                <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
                  {formError}
                </div>
              )}
              <div>
                <label className="label-text">Employee ID *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g., EMP-1007"
                  value={form.employee_id}
                  onChange={(e) => setForm({ ...form, employee_id: e.target.value })}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Ananya Verma"
                  value={form.employee_name}
                  onChange={(e) => setForm({ ...form, employee_name: e.target.value })}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Email Address *</label>
                <input
                  type="email"
                  required
                  placeholder="ananya.verma@example.com"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Department *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Engineering"
                  value={form.department}
                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Employment Status</label>
                <select
                  value={form.employment_status}
                  onChange={(e) =>
                    setForm({ ...form, employment_status: e.target.value as EmploymentStatus })
                  }
                  className="input-field"
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="btn-primary">
                  {submitting ? 'Saving...' : editing ? 'Save Changes' : 'Create Employee'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Employee Assigned Assets Modal */}
      {detailModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
          onClick={() => setDetailModalOpen(false)}
        >
          <div
            className="card w-full max-w-2xl overflow-hidden shadow-xl animate-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {selectedEmployeeDetail
                    ? `Assigned IT Assets — ${selectedEmployeeDetail.employee_name}`
                    : 'Assigned IT Assets'}
                </h2>
                {selectedEmployeeDetail && (
                  <p className="text-xs text-slate-500 mt-0.5">
                    {selectedEmployeeDetail.employee_id} · {selectedEmployeeDetail.department}
                  </p>
                )}
              </div>
              <button
                onClick={() => setDetailModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
                aria-label="Close assigned assets modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-5">
              {loadingDetail ? (
                <LoadingState label="Loading assigned assets..." />
              ) : !selectedEmployeeDetail || selectedEmployeeDetail.assigned_assets.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-6">
                  No IT assets are currently assigned to this employee.
                </p>
              ) : (
                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="min-w-full text-sm">
                    <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="px-4 py-2.5 text-left font-medium">Asset ID</th>
                        <th className="px-4 py-2.5 text-left font-medium">Asset Name</th>
                        <th className="px-4 py-2.5 text-left font-medium">Category</th>
                        <th className="px-4 py-2.5 text-right font-medium">Warranty Expiry</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {selectedEmployeeDetail.assigned_assets.map((asset) => (
                        <tr key={asset.id} className="hover:bg-slate-50">
                          <td className="px-4 py-2.5 font-mono text-xs whitespace-nowrap">
                            <Link
                              to={`/assets/${asset.id}`}
                              onClick={() => setDetailModalOpen(false)}
                              className="text-indigo-600 font-medium hover:underline"
                            >
                              {asset.asset_code}
                            </Link>
                          </td>
                          <td className="px-4 py-2.5 font-medium text-slate-900">
                            {asset.asset_name}
                            <p className="text-xs font-normal text-slate-500">
                              {asset.brand} {asset.model}
                            </p>
                          </td>
                          <td className="px-4 py-2.5 text-slate-600 whitespace-nowrap">
                            {asset.asset_category}
                          </td>
                          <td className="px-4 py-2.5 text-right text-slate-600 tabular-nums whitespace-nowrap">
                            {formatDate(asset.warranty_expiry_date)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
