from datetime import date, datetime
from decimal import Decimal
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator

from app.models import (
    AssetCategory,
    AssetStatus,
    AssignmentAction,
    BillingCycle,
    EmploymentStatus,
    SubscriptionCategory,
    SubscriptionStatus,
    UserRole,
)


# ============================================================
# Auth & User Schemas (Bonus)
# ============================================================
class UserRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    email: str
    role: UserRole
    is_active: bool
    created_at: datetime


class UserRegister(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=150)
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=128)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserRead


# ============================================================
# History Schemas (Bonus)
# ============================================================
class AssetAssignmentHistoryRead(BaseModel):
    id: int
    asset_id: int
    employee_id: int | None
    employee_name: str | None
    employee_code: str | None
    action: AssignmentAction
    performed_by_name: str | None
    notes: str | None
    created_at: datetime


class SubscriptionRenewalHistoryRead(BaseModel):
    id: int
    subscription_id: int
    previous_renewal_date: date
    new_renewal_date: date
    cost_at_renewal: Decimal
    billing_cycle: BillingCycle
    renewed_by_name: str | None
    created_at: datetime


# ============================================================
# Budget & Cost Optimization Schemas (Bonus)
# ============================================================
class BudgetRead(BaseModel):
    id: int | None
    monthly_budget_inr: Decimal
    notes: str | None
    updated_by_name: str | None = None
    updated_at: datetime | None = None


class BudgetUpdate(BaseModel):
    monthly_budget_inr: Decimal = Field(..., gt=0, max_digits=12, decimal_places=2)
    notes: str | None = None


class BudgetVsExpenseResponse(BaseModel):
    as_of_date_ist: date
    monthly_budget_inr: Decimal
    actual_monthly_expense_inr: Decimal
    remaining_budget_inr: Decimal
    budget_utilization_percent: Decimal
    is_over_budget: bool
    annual_budget_inr: Decimal
    annual_projected_expense_inr: Decimal


class OptimizationRecommendation(BaseModel):
    subscription_id: int
    subscription_name: str
    service_provider: str
    recommendation_type: str
    severity: str
    title: str
    description: str
    estimated_monthly_savings_inr: Decimal


class RecommendationsResponse(BaseModel):
    total_estimated_monthly_savings_inr: Decimal
    recommendations: list[OptimizationRecommendation]


# ============================================================
# Reminder Email Schemas (Bonus)
# ============================================================
class ReminderRequest(BaseModel):
    recipient_emails: list[EmailStr] | None = None


class ReminderResponse(BaseModel):
    mode: str
    sent: bool
    recipients: list[str]
    subject: str
    renewal_count: int
    message: str
    preview_text: str


# ============================================================
# Employee Schemas
# ============================================================
class EmployeeBase(BaseModel):
    employee_id: str = Field(..., min_length=2, max_length=50)
    employee_name: str = Field(..., min_length=2, max_length=150)
    email: EmailStr
    department: str = Field(..., min_length=2, max_length=100)
    employment_status: EmploymentStatus = EmploymentStatus.ACTIVE

    @field_validator("employee_id", "employee_name", "department", mode="before")
    @classmethod
    def strip_strings(cls, value: str) -> str:
        if isinstance(value, str):
            return value.strip()
        return value


class EmployeeCreate(EmployeeBase):
    pass


class EmployeeUpdate(BaseModel):
    employee_id: str | None = Field(default=None, min_length=2, max_length=50)
    employee_name: str | None = Field(default=None, min_length=2, max_length=150)
    email: EmailStr | None = None
    department: str | None = Field(default=None, min_length=2, max_length=100)
    employment_status: EmploymentStatus | None = None

    @field_validator("employee_id", "employee_name", "department", mode="before")
    @classmethod
    def strip_optional_strings(cls, value: str | None) -> str | None:
        if isinstance(value, str):
            return value.strip()
        return value

    @model_validator(mode="after")
    def reject_explicit_nulls(self):
        for field_name in self.model_fields_set:
            if getattr(self, field_name) is None:
                raise ValueError(f"Field '{field_name}' cannot be null.")
        return self


class AssignedAssetBrief(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    asset_code: str
    asset_name: str
    asset_category: AssetCategory
    brand: str
    model: str
    asset_status: AssetStatus
    warranty_expiry_date: date


class EmployeeSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    employee_id: str
    employee_name: str
    email: str
    department: str
    employment_status: EmploymentStatus


class EmployeeRead(EmployeeSummary):
    created_at: datetime
    updated_at: datetime
    assigned_asset_count: int = 0


class EmployeeDetailRead(EmployeeRead):
    assigned_assets: list[AssignedAssetBrief] = []


# ============================================================
# Asset Schemas
# ============================================================
class AssetCreate(BaseModel):
    asset_code: str = Field(..., min_length=2, max_length=50)
    asset_name: str = Field(..., min_length=2, max_length=150)
    asset_category: AssetCategory
    brand: str = Field(..., min_length=1, max_length=100)
    model: str = Field(..., min_length=1, max_length=100)
    serial_number: str = Field(..., min_length=1, max_length=100)
    purchase_date: date
    purchase_price: Decimal = Field(..., gt=0, max_digits=12, decimal_places=2)
    warranty_expiry_date: date
    notes: str | None = None

    @field_validator("asset_code", "asset_name", "brand", "model", "serial_number", mode="before")
    @classmethod
    def strip_fields(cls, value: str) -> str:
        if isinstance(value, str):
            return value.strip()
        return value

    @model_validator(mode="after")
    def validate_dates(self):
        if self.warranty_expiry_date < self.purchase_date:
            raise ValueError("Warranty expiry date cannot be earlier than the purchase date.")
        return self


class AssetUpdate(BaseModel):
    asset_code: str | None = Field(default=None, min_length=2, max_length=50)
    asset_name: str | None = Field(default=None, min_length=2, max_length=150)
    asset_category: AssetCategory | None = None
    brand: str | None = Field(default=None, min_length=1, max_length=100)
    model: str | None = Field(default=None, min_length=1, max_length=100)
    serial_number: str | None = Field(default=None, min_length=1, max_length=100)
    purchase_date: date | None = None
    purchase_price: Decimal | None = Field(default=None, gt=0, max_digits=12, decimal_places=2)
    warranty_expiry_date: date | None = None
    asset_status: AssetStatus | None = None
    notes: str | None = None

    @field_validator("asset_code", "asset_name", "brand", "model", "serial_number", mode="before")
    @classmethod
    def strip_optional_fields(cls, value: str | None) -> str | None:
        if isinstance(value, str):
            return value.strip()
        return value

    @model_validator(mode="after")
    def reject_explicit_nulls(self):
        for field_name in self.model_fields_set:
            if field_name != "notes" and getattr(self, field_name) is None:
                raise ValueError(f"Field '{field_name}' cannot be null.")
        return self


class AssetAssignRequest(BaseModel):
    employee_id: int = Field(..., description="Primary key ID of the active employee.")


class AssetRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    asset_code: str
    asset_name: str
    asset_category: AssetCategory
    brand: str
    model: str
    serial_number: str
    purchase_date: date
    purchase_price: Decimal
    warranty_expiry_date: date
    asset_status: AssetStatus
    assigned_employee_id: int | None
    assigned_employee: EmployeeSummary | None = None
    notes: str | None
    created_at: datetime
    updated_at: datetime


# ============================================================
# Subscription Schemas
# ============================================================
class SubscriptionCreate(BaseModel):
    subscription_name: str = Field(..., min_length=2, max_length=150)
    service_provider: str = Field(..., min_length=1, max_length=150)
    subscription_category: SubscriptionCategory
    subscription_cost: Decimal = Field(..., gt=0, max_digits=12, decimal_places=2)
    billing_cycle: BillingCycle
    subscription_start_date: date
    next_renewal_date: date
    total_licenses: int = Field(..., gt=0)
    used_licenses: int = Field(default=0, ge=0)
    subscription_status: SubscriptionStatus = SubscriptionStatus.ACTIVE
    auto_renewal: bool = True
    notes: str | None = None

    @field_validator("subscription_name", "service_provider", mode="before")
    @classmethod
    def strip_fields(cls, value: str) -> str:
        if isinstance(value, str):
            return value.strip()
        return value

    @model_validator(mode="after")
    def validate_business_rules(self):
        if self.used_licenses > self.total_licenses:
            raise ValueError("Used licenses cannot exceed purchased licenses.")
        if self.next_renewal_date < self.subscription_start_date:
            raise ValueError("Next renewal date cannot be earlier than the subscription start date.")
        return self


class SubscriptionUpdate(BaseModel):
    subscription_name: str | None = Field(default=None, min_length=2, max_length=150)
    service_provider: str | None = Field(default=None, min_length=1, max_length=150)
    subscription_category: SubscriptionCategory | None = None
    subscription_cost: Decimal | None = Field(default=None, gt=0, max_digits=12, decimal_places=2)
    billing_cycle: BillingCycle | None = None
    subscription_start_date: date | None = None
    next_renewal_date: date | None = None
    total_licenses: int | None = Field(default=None, gt=0)
    used_licenses: int | None = Field(default=None, ge=0)
    subscription_status: SubscriptionStatus | None = None
    auto_renewal: bool | None = None
    notes: str | None = None

    @field_validator("subscription_name", "service_provider", mode="before")
    @classmethod
    def strip_optional_fields(cls, value: str | None) -> str | None:
        if isinstance(value, str):
            return value.strip()
        return value

    @model_validator(mode="after")
    def reject_explicit_nulls(self):
        for field_name in self.model_fields_set:
            if field_name != "notes" and getattr(self, field_name) is None:
                raise ValueError(f"Field '{field_name}' cannot be null.")
        return self


class SubscriptionRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    subscription_name: str
    service_provider: str
    subscription_category: SubscriptionCategory
    subscription_cost: Decimal
    billing_cycle: BillingCycle
    subscription_start_date: date
    next_renewal_date: date
    total_licenses: int
    used_licenses: int
    unused_licenses: int
    license_utilization_percent: Decimal
    is_underutilized: bool
    monthly_equivalent_cost: Decimal
    annual_equivalent_cost: Decimal
    estimated_monthly_unused_cost: Decimal
    subscription_status: SubscriptionStatus
    auto_renewal: bool
    notes: str | None
    created_at: datetime
    updated_at: datetime


# ============================================================
# Dashboard Schemas
# ============================================================
class DashboardSummary(BaseModel):
    as_of_date_ist: date
    total_it_assets: int
    assigned_assets: int
    available_assets: int
    assets_under_maintenance: int
    retired_assets: int
    total_it_asset_purchase_value: Decimal
    active_software_subscriptions: int
    estimated_monthly_subscription_expenses: Decimal
    estimated_annual_subscription_expenses: Decimal
    subscriptions_renewing_within_30_days: int
    assets_with_warranty_expiring_within_30_days: int
    total_unused_software_licenses: int
    estimated_monthly_unused_license_cost: Decimal


class CategoryExpenseItem(BaseModel):
    category: str
    monthly_cost: Decimal
    annual_cost: Decimal
    subscription_count: int


class ProviderExpenseItem(BaseModel):
    provider: str
    monthly_cost: Decimal
    annual_cost: Decimal
    subscription_count: int


class DistributionItem(BaseModel):
    label: str
    count: int


class LicenseUtilizationItem(BaseModel):
    id: int
    subscription_name: str
    service_provider: str
    total_licenses: int
    used_licenses: int
    unused_licenses: int
    utilization_percent: Decimal
    is_underutilized: bool
    estimated_monthly_unused_cost: Decimal


class DashboardExpensesResponse(BaseModel):
    expenses_by_category: list[CategoryExpenseItem]
    expenses_by_provider: list[ProviderExpenseItem]
    assets_by_category: list[DistributionItem]
    assets_by_status: list[DistributionItem]
    license_utilization: list[LicenseUtilizationItem]


class UpcomingRenewalItem(BaseModel):
    id: int
    subscription_name: str
    service_provider: str
    subscription_category: SubscriptionCategory
    billing_cycle: BillingCycle
    subscription_cost: Decimal
    next_renewal_date: date
    days_until_renewal: int
    auto_renewal: bool


class ExpiringWarrantyItem(BaseModel):
    id: int
    asset_code: str
    asset_name: str
    asset_category: AssetCategory
    brand: str
    asset_status: AssetStatus
    assigned_employee_name: str | None
    warranty_expiry_date: date
    days_until_expiry: int


class UpcomingRenewalsResponse(BaseModel):
    as_of_date_ist: date
    window_end_date_ist: date
    upcoming_renewals: list[UpcomingRenewalItem]
    expiring_warranties: list[ExpiringWarrantyItem]
