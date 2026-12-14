from datetime import date, datetime
from decimal import Decimal
import enum

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    Enum as SQLEnum,
    ForeignKey,
    Integer,
    Numeric,
    String,
    Text,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class UserRole(str, enum.Enum):
    ADMIN = "admin"
    MANAGER = "manager"
    VIEWER = "viewer"


class EmploymentStatus(str, enum.Enum):
    ACTIVE = "Active"
    INACTIVE = "Inactive"


class AssetCategory(str, enum.Enum):
    LAPTOP = "Laptop"
    DESKTOP = "Desktop"
    MOBILE_PHONE = "Mobile Phone"
    MONITOR = "Monitor"
    NETWORKING_EQUIPMENT = "Networking Equipment"
    ACCESSORIES = "Accessories"
    OTHER = "Other"


class AssetStatus(str, enum.Enum):
    AVAILABLE = "Available"
    ASSIGNED = "Assigned"
    UNDER_MAINTENANCE = "Under Maintenance"
    RETIRED = "Retired"


class AssignmentAction(str, enum.Enum):
    ASSIGNED = "Assigned"
    UNASSIGNED = "Unassigned"


class SubscriptionCategory(str, enum.Enum):
    PRODUCTIVITY_SOFTWARE = "Productivity Software"
    CLOUD_INFRASTRUCTURE = "Cloud Infrastructure"
    ARTIFICIAL_INTELLIGENCE = "Artificial Intelligence"
    DEVELOPER_TOOLS = "Developer Tools"
    SECURITY = "Security"
    DOMAIN_AND_HOSTING = "Domain and Hosting"
    COMMUNICATION = "Communication"
    OTHER = "Other"


class BillingCycle(str, enum.Enum):
    MONTHLY = "Monthly"
    QUARTERLY = "Quarterly"
    HALF_YEARLY = "Half-Yearly"
    YEARLY = "Yearly"


class SubscriptionStatus(str, enum.Enum):
    ACTIVE = "Active"
    EXPIRED = "Expired"
    CANCELLED = "Cancelled"


def _enum_values(enum_cls: type[enum.Enum]) -> list[str]:
    return [member.value for member in enum_cls]


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    full_name: Mapped[str] = mapped_column(String(150), nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[UserRole] = mapped_column(
        SQLEnum(UserRole, values_callable=_enum_values, native_enum=False, length=20),
        nullable=False,
        default=UserRole.VIEWER,
        index=True,
    )
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.now(), onupdate=func.now()
    )


class Employee(Base):
    __tablename__ = "employees"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    employee_id: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    employee_name: Mapped[str] = mapped_column(String(150), nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    department: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    employment_status: Mapped[EmploymentStatus] = mapped_column(
        SQLEnum(
            EmploymentStatus,
            values_callable=_enum_values,
            native_enum=False,
            length=20,
        ),
        nullable=False,
        default=EmploymentStatus.ACTIVE,
        index=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.now(), onupdate=func.now()
    )

    assets: Mapped[list["Asset"]] = relationship("Asset", back_populates="assigned_employee")


class Asset(Base):
    __tablename__ = "assets"
    __table_args__ = (
        CheckConstraint("purchase_price > 0", name="chk_assets_purchase_price"),
        CheckConstraint("warranty_expiry_date >= purchase_date", name="chk_assets_warranty_date"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    asset_code: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    asset_name: Mapped[str] = mapped_column(String(150), nullable=False)
    asset_category: Mapped[AssetCategory] = mapped_column(
        SQLEnum(
            AssetCategory,
            values_callable=_enum_values,
            native_enum=False,
            length=40,
        ),
        nullable=False,
        index=True,
    )
    brand: Mapped[str] = mapped_column(String(100), nullable=False)
    model: Mapped[str] = mapped_column(String(100), nullable=False)
    serial_number: Mapped[str] = mapped_column(String(100), nullable=False)
    purchase_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    purchase_price: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    warranty_expiry_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    asset_status: Mapped[AssetStatus] = mapped_column(
        SQLEnum(
            AssetStatus,
            values_callable=_enum_values,
            native_enum=False,
            length=30,
        ),
        nullable=False,
        default=AssetStatus.AVAILABLE,
        index=True,
    )
    assigned_employee_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("employees.id", ondelete="SET NULL", onupdate="CASCADE"),
        nullable=True,
        index=True,
    )
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.now(), onupdate=func.now()
    )

    assigned_employee: Mapped[Employee | None] = relationship("Employee", back_populates="assets")
    assignment_history: Mapped[list["AssetAssignmentHistory"]] = relationship(
        "AssetAssignmentHistory",
        back_populates="asset",
        cascade="all, delete-orphan",
        order_by="AssetAssignmentHistory.created_at.desc()",
    )


class AssetAssignmentHistory(Base):
    __tablename__ = "asset_assignment_history"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    asset_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("assets.id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=False,
        index=True,
    )
    employee_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("employees.id", ondelete="SET NULL", onupdate="CASCADE"),
        nullable=True,
    )
    action: Mapped[AssignmentAction] = mapped_column(
        SQLEnum(
            AssignmentAction,
            values_callable=_enum_values,
            native_enum=False,
            length=20,
        ),
        nullable=False,
    )
    performed_by_user_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="SET NULL", onupdate="CASCADE"),
        nullable=True,
    )
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.now(), index=True
    )

    asset: Mapped[Asset] = relationship("Asset", back_populates="assignment_history")
    employee: Mapped[Employee | None] = relationship("Employee")
    performed_by: Mapped[User | None] = relationship("User")


class Subscription(Base):
    __tablename__ = "subscriptions"
    __table_args__ = (
        CheckConstraint("subscription_cost > 0", name="chk_subs_cost"),
        CheckConstraint("total_licenses > 0", name="chk_subs_total_licenses"),
        CheckConstraint(
            "used_licenses >= 0 AND used_licenses <= total_licenses",
            name="chk_subs_used_licenses",
        ),
        CheckConstraint(
            "next_renewal_date >= subscription_start_date",
            name="chk_subs_renewal_date",
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    subscription_name: Mapped[str] = mapped_column(String(150), nullable=False)
    service_provider: Mapped[str] = mapped_column(String(150), nullable=False, index=True)
    subscription_category: Mapped[SubscriptionCategory] = mapped_column(
        SQLEnum(
            SubscriptionCategory,
            values_callable=_enum_values,
            native_enum=False,
            length=40,
        ),
        nullable=False,
        index=True,
    )
    subscription_cost: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    billing_cycle: Mapped[BillingCycle] = mapped_column(
        SQLEnum(
            BillingCycle,
            values_callable=_enum_values,
            native_enum=False,
            length=20,
        ),
        nullable=False,
        index=True,
    )
    subscription_start_date: Mapped[date] = mapped_column(Date, nullable=False)
    next_renewal_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    total_licenses: Mapped[int] = mapped_column(Integer, nullable=False)
    used_licenses: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    subscription_status: Mapped[SubscriptionStatus] = mapped_column(
        SQLEnum(
            SubscriptionStatus,
            values_callable=_enum_values,
            native_enum=False,
            length=20,
        ),
        nullable=False,
        default=SubscriptionStatus.ACTIVE,
        index=True,
    )
    auto_renewal: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.now(), onupdate=func.now()
    )

    renewal_history: Mapped[list["SubscriptionRenewalHistory"]] = relationship(
        "SubscriptionRenewalHistory",
        back_populates="subscription",
        cascade="all, delete-orphan",
        order_by="SubscriptionRenewalHistory.created_at.desc()",
    )


class SubscriptionRenewalHistory(Base):
    __tablename__ = "subscription_renewal_history"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    subscription_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("subscriptions.id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=False,
        index=True,
    )
    previous_renewal_date: Mapped[date] = mapped_column(Date, nullable=False)
    new_renewal_date: Mapped[date] = mapped_column(Date, nullable=False)
    cost_at_renewal: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    billing_cycle: Mapped[BillingCycle] = mapped_column(
        SQLEnum(BillingCycle, values_callable=_enum_values, native_enum=False, length=20),
        nullable=False,
    )
    renewed_by_user_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="SET NULL", onupdate="CASCADE"),
        nullable=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.now(), index=True
    )

    subscription: Mapped[Subscription] = relationship(
        "Subscription", back_populates="renewal_history"
    )
    renewed_by: Mapped[User | None] = relationship("User")


class BudgetSettings(Base):
    __tablename__ = "budget_settings"
    __table_args__ = (CheckConstraint("monthly_budget_inr > 0", name="chk_budget_positive"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    monthly_budget_inr: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    updated_by_user_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="SET NULL", onupdate="CASCADE"),
        nullable=True,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.now(), onupdate=func.now()
    )

    updated_by: Mapped[User | None] = relationship("User")
