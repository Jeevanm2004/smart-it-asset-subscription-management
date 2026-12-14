import axios from 'axios'
import type {
  Asset,
  AssetAssignmentHistoryItem,
  AssetCategory,
  AssetStatus,
  BillingCycle,
  BudgetSettings,
  BudgetVsExpenseResponse,
  DashboardExpensesResponse,
  DashboardSummary,
  Employee,
  EmployeeDetail,
  EmploymentStatus,
  RecommendationsResponse,
  ReminderResponse,
  Subscription,
  SubscriptionCategory,
  SubscriptionRenewalHistoryItem,
  SubscriptionStatus,
  TokenResponse,
  UpcomingRenewalsResponse,
  User,
} from '../types'

const baseURL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000'
export const TOKEN_STORAGE_KEY = 'payassured_itam_token'

export const api = axios.create({
  baseURL,
  headers: {
    'Content-Type': 'application/json',
  },
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY)
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status
    const url = String(error?.config?.url || '')
    if (status === 401 && !url.includes('/auth/login') && !url.includes('/auth/register')) {
      localStorage.removeItem(TOKEN_STORAGE_KEY)
      window.dispatchEvent(new Event('payassured:unauthorized'))
    }
    return Promise.reject(error)
  }
)

export async function downloadAuthenticatedBlob(path: string, filename: string) {
  const res = await api.get(path, { responseType: 'blob' })
  const url = URL.createObjectURL(res.data)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export const authApi = {
  login: (email: string, password: string) =>
    api.post<TokenResponse>('/auth/login', { email, password }).then((r) => r.data),
  register: (full_name: string, email: string, password: string) =>
    api.post<TokenResponse>('/auth/register', { full_name, email, password }).then((r) => r.data),
  me: () => api.get<User>('/auth/me').then((r) => r.data),
}

export const employeesApi = {
  list: (params?: { department?: string; status?: EmploymentStatus | ''; search?: string }) =>
    api
      .get<Employee[]>('/employees', {
        params: {
          department: params?.department || undefined,
          status: params?.status || undefined,
          search: params?.search || undefined,
        },
      })
      .then((r) => r.data),
  get: (id: number) => api.get<EmployeeDetail>(`/employees/${id}`).then((r) => r.data),
  create: (payload: {
    employee_id: string
    employee_name: string
    email: string
    department: string
    employment_status: EmploymentStatus
  }) => api.post<Employee>('/employees', payload).then((r) => r.data),
  update: (
    id: number,
    payload: Partial<{
      employee_id: string
      employee_name: string
      email: string
      department: string
      employment_status: EmploymentStatus
    }>
  ) => api.patch<Employee>(`/employees/${id}`, payload).then((r) => r.data),
}

export const assetsApi = {
  list: (params?: {
    category?: AssetCategory | ''
    status?: AssetStatus | ''
    assigned_employee_id?: string | number
    search?: string
    sort_by?: 'purchase_price' | 'purchase_date' | 'created_at' | 'asset_name'
    sort_order?: 'asc' | 'desc'
  }) =>
    api
      .get<Asset[]>('/assets', {
        params: {
          category: params?.category || undefined,
          status: params?.status || undefined,
          assigned_employee_id: params?.assigned_employee_id || undefined,
          search: params?.search || undefined,
          sort_by: params?.sort_by || undefined,
          sort_order: params?.sort_order || undefined,
        },
      })
      .then((r) => r.data),
  get: (id: number) => api.get<Asset>(`/assets/${id}`).then((r) => r.data),
  history: (id: number) =>
    api.get<AssetAssignmentHistoryItem[]>(`/assets/${id}/history`).then((r) => r.data),
  qrCodeBlob: (id: number) =>
    api.get<Blob>(`/assets/${id}/qrcode`, { responseType: 'blob' }).then((r) => r.data),
  create: (payload: {
    asset_code: string
    asset_name: string
    asset_category: AssetCategory
    brand: string
    model: string
    serial_number: string
    purchase_date: string
    purchase_price: number
    warranty_expiry_date: string
    notes?: string
  }) => api.post<Asset>('/assets', payload).then((r) => r.data),
  update: (
    id: number,
    payload: Partial<{
      asset_code: string
      asset_name: string
      asset_category: AssetCategory
      brand: string
      model: string
      serial_number: string
      purchase_date: string
      purchase_price: number
      warranty_expiry_date: string
      asset_status: AssetStatus
      notes: string | null
    }>
  ) => api.patch<Asset>(`/assets/${id}`, payload).then((r) => r.data),
  assign: (id: number, employee_id: number) =>
    api.post<Asset>(`/assets/${id}/assign`, { employee_id }).then((r) => r.data),
  unassign: (id: number) => api.post<Asset>(`/assets/${id}/unassign`).then((r) => r.data),
}

export const subscriptionsApi = {
  list: (params?: {
    status?: SubscriptionStatus | ''
    category?: SubscriptionCategory | ''
    billing_cycle?: BillingCycle | ''
    search?: string
  }) =>
    api
      .get<Subscription[]>('/subscriptions', {
        params: {
          status: params?.status || undefined,
          category: params?.category || undefined,
          billing_cycle: params?.billing_cycle || undefined,
          search: params?.search || undefined,
        },
      })
      .then((r) => r.data),
  get: (id: number) => api.get<Subscription>(`/subscriptions/${id}`).then((r) => r.data),
  history: (id: number) =>
    api
      .get<SubscriptionRenewalHistoryItem[]>(`/subscriptions/${id}/history`)
      .then((r) => r.data),
  create: (payload: {
    subscription_name: string
    service_provider: string
    subscription_category: SubscriptionCategory
    subscription_cost: number
    billing_cycle: BillingCycle
    subscription_start_date: string
    next_renewal_date: string
    total_licenses: number
    used_licenses: number
    subscription_status: SubscriptionStatus
    auto_renewal: boolean
    notes?: string
  }) => api.post<Subscription>('/subscriptions', payload).then((r) => r.data),
  update: (
    id: number,
    payload: Partial<{
      subscription_name: string
      service_provider: string
      subscription_category: SubscriptionCategory
      subscription_cost: number
      billing_cycle: BillingCycle
      subscription_start_date: string
      next_renewal_date: string
      total_licenses: number
      used_licenses: number
      subscription_status: SubscriptionStatus
      auto_renewal: boolean
      notes: string | null
    }>
  ) => api.patch<Subscription>(`/subscriptions/${id}`, payload).then((r) => r.data),
  renew: (id: number) => api.post<Subscription>(`/subscriptions/${id}/renew`).then((r) => r.data),
}

export const dashboardApi = {
  summary: () => api.get<DashboardSummary>('/dashboard/summary').then((r) => r.data),
  expenses: () => api.get<DashboardExpensesResponse>('/dashboard/expenses').then((r) => r.data),
  upcomingRenewals: () =>
    api.get<UpcomingRenewalsResponse>('/dashboard/upcoming-renewals').then((r) => r.data),
  budgetVsExpense: () =>
    api.get<BudgetVsExpenseResponse>('/dashboard/budget-vs-expense').then((r) => r.data),
  recommendations: () =>
    api.get<RecommendationsResponse>('/dashboard/recommendations').then((r) => r.data),
}

export const budgetApi = {
  get: () => api.get<BudgetSettings>('/budget').then((r) => r.data),
  update: (monthly_budget_inr: number, notes?: string) =>
    api.patch<BudgetSettings>('/budget', { monthly_budget_inr, notes }).then((r) => r.data),
}

export const remindersApi = {
  sendUpcoming: (recipient_emails?: string[]) =>
    api
      .post<ReminderResponse>('/reminders/send-upcoming', {
        recipient_emails: recipient_emails?.length ? recipient_emails : undefined,
      })
      .then((r) => r.data),
}
