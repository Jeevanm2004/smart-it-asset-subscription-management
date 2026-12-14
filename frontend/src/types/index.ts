export type EmploymentStatus = 'Active' | 'Inactive'

export type AssetCategory =
  | 'Laptop'
  | 'Desktop'
  | 'Mobile Phone'
  | 'Monitor'
  | 'Networking Equipment'
  | 'Accessories'
  | 'Other'

export type AssetStatus = 'Available' | 'Assigned' | 'Under Maintenance' | 'Retired'

export type SubscriptionCategory =
  | 'Productivity Software'
  | 'Cloud Infrastructure'
  | 'Artificial Intelligence'
  | 'Developer Tools'
  | 'Security'
  | 'Domain and Hosting'
  | 'Communication'
  | 'Other'

export type BillingCycle = 'Monthly' | 'Quarterly' | 'Half-Yearly' | 'Yearly'

export type SubscriptionStatus = 'Active' | 'Expired' | 'Cancelled'

export const ASSET_CATEGORIES: AssetCategory[] = [
  'Laptop',
  'Desktop',
  'Mobile Phone',
  'Monitor',
  'Networking Equipment',
  'Accessories',
  'Other',
]

export const ASSET_STATUSES: AssetStatus[] = [
  'Available',
  'Assigned',
  'Under Maintenance',
  'Retired',
]

export const SUBSCRIPTION_CATEGORIES: SubscriptionCategory[] = [
  'Productivity Software',
  'Cloud Infrastructure',
  'Artificial Intelligence',
  'Developer Tools',
  'Security',
  'Domain and Hosting',
  'Communication',
  'Other',
]

export const BILLING_CYCLES: BillingCycle[] = [
  'Monthly',
  'Quarterly',
  'Half-Yearly',
  'Yearly',
]

export const SUBSCRIPTION_STATUSES: SubscriptionStatus[] = [
  'Active',
  'Expired',
  'Cancelled',
]

export interface EmployeeSummary {
  id: number
  employee_id: string
  employee_name: string
  email: string
  department: string
  employment_status: EmploymentStatus
}

export interface AssignedAssetBrief {
  id: number
  asset_code: string
  asset_name: string
  asset_category: AssetCategory
  brand: string
  model: string
  asset_status: AssetStatus
  warranty_expiry_date: string
}

export interface Employee extends EmployeeSummary {
  created_at: string
  updated_at: string
  assigned_asset_count: number
}

export interface EmployeeDetail extends Employee {
  assigned_assets: AssignedAssetBrief[]
}

export interface Asset {
  id: number
  asset_code: string
  asset_name: string
  asset_category: AssetCategory
  brand: string
  model: string
  serial_number: string
  purchase_date: string
  purchase_price: string | number
  warranty_expiry_date: string
  asset_status: AssetStatus
  assigned_employee_id: number | null
  assigned_employee: EmployeeSummary | null
  notes: string | null
  created_at: string
  updated_at: string
}

export interface Subscription {
  id: number
  subscription_name: string
  service_provider: string
  subscription_category: SubscriptionCategory
  subscription_cost: string | number
  billing_cycle: BillingCycle
  subscription_start_date: string
  next_renewal_date: string
  total_licenses: number
  used_licenses: number
  unused_licenses: number
  license_utilization_percent: string | number
  is_underutilized: boolean
  monthly_equivalent_cost: string | number
  annual_equivalent_cost: string | number
  estimated_monthly_unused_cost: string | number
  subscription_status: SubscriptionStatus
  auto_renewal: boolean
  notes: string | null
  created_at: string
  updated_at: string
}

export interface DashboardSummary {
  as_of_date_ist: string
  total_it_assets: number
  assigned_assets: number
  available_assets: number
  assets_under_maintenance: number
  retired_assets: number
  total_it_asset_purchase_value: string | number
  active_software_subscriptions: number
  estimated_monthly_subscription_expenses: string | number
  estimated_annual_subscription_expenses: string | number
  subscriptions_renewing_within_30_days: number
  assets_with_warranty_expiring_within_30_days: number
  total_unused_software_licenses: number
  estimated_monthly_unused_license_cost: string | number
}

export interface CategoryExpenseItem {
  category: string
  monthly_cost: string | number
  annual_cost: string | number
  subscription_count: number
}

export interface ProviderExpenseItem {
  provider: string
  monthly_cost: string | number
  annual_cost: string | number
  subscription_count: number
}

export interface DistributionItem {
  label: string
  count: number
}

export interface LicenseUtilizationItem {
  id: number
  subscription_name: string
  service_provider: string
  total_licenses: number
  used_licenses: number
  unused_licenses: number
  utilization_percent: string | number
  is_underutilized: boolean
  estimated_monthly_unused_cost: string | number
}

export interface DashboardExpensesResponse {
  expenses_by_category: CategoryExpenseItem[]
  expenses_by_provider: ProviderExpenseItem[]
  assets_by_category: DistributionItem[]
  assets_by_status: DistributionItem[]
  license_utilization: LicenseUtilizationItem[]
}

export interface UpcomingRenewalItem {
  id: number
  subscription_name: string
  service_provider: string
  subscription_category: SubscriptionCategory
  billing_cycle: BillingCycle
  subscription_cost: string | number
  next_renewal_date: string
  days_until_renewal: number
  auto_renewal: boolean
}

export interface ExpiringWarrantyItem {
  id: number
  asset_code: string
  asset_name: string
  asset_category: AssetCategory
  brand: string
  asset_status: AssetStatus
  assigned_employee_name: string | null
  warranty_expiry_date: string
  days_until_expiry: number
}

export interface UpcomingRenewalsResponse {
  as_of_date_ist: string
  window_end_date_ist: string
  upcoming_renewals: UpcomingRenewalItem[]
  expiring_warranties: ExpiringWarrantyItem[]
}

export type UserRole = 'admin' | 'manager' | 'viewer'

export interface User {
  id: number
  full_name: string
  email: string
  role: UserRole
  is_active: boolean
  created_at: string
}

export interface TokenResponse {
  access_token: string
  token_type: string
  user: User
}

export interface AssetAssignmentHistoryItem {
  id: number
  asset_id: number
  employee_id: number | null
  employee_name: string | null
  employee_code: string | null
  action: 'Assigned' | 'Unassigned'
  performed_by_name: string | null
  notes: string | null
  created_at: string
}

export interface SubscriptionRenewalHistoryItem {
  id: number
  subscription_id: number
  previous_renewal_date: string
  new_renewal_date: string
  cost_at_renewal: string | number
  billing_cycle: BillingCycle
  renewed_by_name: string | null
  created_at: string
}

export interface BudgetSettings {
  id: number | null
  monthly_budget_inr: string | number
  notes: string | null
  updated_by_name: string | null
  updated_at: string | null
}

export interface BudgetVsExpenseResponse {
  as_of_date_ist: string
  monthly_budget_inr: string | number
  actual_monthly_expense_inr: string | number
  remaining_budget_inr: string | number
  budget_utilization_percent: string | number
  is_over_budget: boolean
  annual_budget_inr: string | number
  annual_projected_expense_inr: string | number
}

export interface OptimizationRecommendation {
  subscription_id: number
  subscription_name: string
  service_provider: string
  recommendation_type: string
  severity: 'high' | 'medium' | 'low'
  title: string
  description: string
  estimated_monthly_savings_inr: string | number
}

export interface RecommendationsResponse {
  total_estimated_monthly_savings_inr: string | number
  recommendations: OptimizationRecommendation[]
}

export interface ReminderResponse {
  mode: string
  sent: boolean
  recipients: string[]
  subject: string
  renewal_count: number
  message: string
  preview_text: string
}
