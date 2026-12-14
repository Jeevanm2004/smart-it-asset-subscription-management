"""Idempotent database table creation and sample seed helper for cloud deployments."""

from datetime import date
from decimal import Decimal
import logging

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import Base, SessionLocal, engine
from app.models import (
    Asset,
    AssetAssignmentHistory,
    AssetCategory,
    AssetStatus,
    AssignmentAction,
    BillingCycle,
    BudgetSettings,
    Employee,
    EmploymentStatus,
    Subscription,
    SubscriptionCategory,
    SubscriptionRenewalHistory,
    SubscriptionStatus,
    User,
    UserRole,
)
from app.security import hash_password

logger = logging.getLogger(__name__)


def init_and_seed_if_empty() -> None:
    """Create tables if missing and seed demo records when the users table is empty."""
    Base.metadata.create_all(bind=engine)

    db: Session = SessionLocal()
    try:
        has_user = db.execute(select(User.id)).first() is not None
        if has_user:
            return

        logger.info("Empty database detected; seeding initial demo data...")

        admin = User(
            full_name="IT Administrator",
            email="admin@payassured.demo",
            password_hash=hash_password("Admin@123"),
            role=UserRole.ADMIN,
            is_active=True,
        )
        manager = User(
            full_name="IT Asset Manager",
            email="manager@payassured.demo",
            password_hash=hash_password("Manager@123"),
            role=UserRole.MANAGER,
            is_active=True,
        )
        viewer = User(
            full_name="Finance Viewer",
            email="viewer@payassured.demo",
            password_hash=hash_password("Viewer@123"),
            role=UserRole.VIEWER,
            is_active=True,
        )
        db.add_all([admin, manager, viewer])
        db.flush()

        employees = [
            Employee(employee_id="EMP-1001", employee_name="Aarav Sharma", email="aarav.sharma@example.com", department="Engineering", employment_status=EmploymentStatus.ACTIVE),
            Employee(employee_id="EMP-1002", employee_name="Priya Nair", email="priya.nair@example.com", department="Engineering", employment_status=EmploymentStatus.ACTIVE),
            Employee(employee_id="EMP-1003", employee_name="Rohan Kulkarni", email="rohan.kulkarni@example.com", department="Product", employment_status=EmploymentStatus.ACTIVE),
            Employee(employee_id="EMP-1004", employee_name="Sneha Reddy", email="sneha.reddy@example.com", department="Design", employment_status=EmploymentStatus.ACTIVE),
            Employee(employee_id="EMP-1005", employee_name="Vikram Mehta", email="vikram.mehta@example.com", department="Finance", employment_status=EmploymentStatus.ACTIVE),
            Employee(employee_id="EMP-1006", employee_name="Kavya Deshmukh", email="kavya.deshmukh@example.com", department="Operations", employment_status=EmploymentStatus.INACTIVE),
        ]
        db.add_all(employees)
        db.flush()

        assets = [
            Asset(asset_code="AST-2001", asset_name='MacBook Pro 14"', asset_category=AssetCategory.LAPTOP, brand="Apple", model="MacBook Pro M3 Pro", serial_number="SN-MBP-849201", purchase_date=date(2024, 1, 5), purchase_price=Decimal("189900.00"), warranty_expiry_date=date(2027, 1, 5), asset_status=AssetStatus.ASSIGNED, assigned_employee_id=employees[0].id, notes="Primary backend development laptop. Warranty expiring soon."),
            Asset(asset_code="AST-2002", asset_name="Dell XPS 15", asset_category=AssetCategory.LAPTOP, brand="Dell", model="XPS 15 9530", serial_number="SN-DXP-732910", purchase_date=date(2024, 3, 12), purchase_price=Decimal("142500.00"), warranty_expiry_date=date(2027, 3, 12), asset_status=AssetStatus.ASSIGNED, assigned_employee_id=employees[1].id, notes="Frontend engineering workstation."),
            Asset(asset_code="AST-2003", asset_name="ThinkPad X1 Carbon Gen 11", asset_category=AssetCategory.LAPTOP, brand="Lenovo", model="X1 Carbon Gen 11", serial_number="SN-TPX-554120", purchase_date=date(2025, 6, 18), purchase_price=Decimal("128000.00"), warranty_expiry_date=date(2028, 6, 18), asset_status=AssetStatus.AVAILABLE, assigned_employee_id=None, notes="Ready for onboarding new engineering hires."),
            Asset(asset_code="AST-2004", asset_name='iMac 24" M3', asset_category=AssetCategory.DESKTOP, brand="Apple", model="iMac 24-inch", serial_number="SN-IMC-992014", purchase_date=date(2024, 2, 20), purchase_price=Decimal("154900.00"), warranty_expiry_date=date(2027, 2, 20), asset_status=AssetStatus.ASSIGNED, assigned_employee_id=employees[3].id, notes="UI/UX design studio desktop."),
            Asset(asset_code="AST-2005", asset_name="HP EliteDesk 800 G9", asset_category=AssetCategory.DESKTOP, brand="HP", model="EliteDesk 800 G9", serial_number="SN-HPE-310482", purchase_date=date(2023, 12, 28), purchase_price=Decimal("78500.00"), warranty_expiry_date=date(2026, 12, 28), asset_status=AssetStatus.AVAILABLE, assigned_employee_id=None, notes="Spare office desktop; warranty expiring this month."),
            Asset(asset_code="AST-2006", asset_name="iPhone 15 Pro", asset_category=AssetCategory.MOBILE_PHONE, brand="Apple", model="iPhone 15 Pro 256GB", serial_number="SN-IPH-441982", purchase_date=date(2024, 9, 10), purchase_price=Decimal("134900.00"), warranty_expiry_date=date(2027, 9, 10), asset_status=AssetStatus.ASSIGNED, assigned_employee_id=employees[2].id, notes="QA & product testing device."),
            Asset(asset_code="AST-2007", asset_name="Samsung Galaxy S24", asset_category=AssetCategory.MOBILE_PHONE, brand="Samsung", model="Galaxy S24 5G", serial_number="SN-SGS-663201", purchase_date=date(2025, 1, 15), purchase_price=Decimal("79999.00"), warranty_expiry_date=date(2027, 1, 15), asset_status=AssetStatus.UNDER_MAINTENANCE, assigned_employee_id=None, notes="Battery replacement in progress at authorized service center."),
            Asset(asset_code="AST-2008", asset_name='Dell UltraSharp 27" 4K', asset_category=AssetCategory.MONITOR, brand="Dell", model="U2723QE", serial_number="SN-DUL-118293", purchase_date=date(2024, 1, 2), purchase_price=Decimal("54000.00"), warranty_expiry_date=date(2027, 1, 2), asset_status=AssetStatus.ASSIGNED, assigned_employee_id=employees[0].id, notes="External 4K display paired with AST-2001. Warranty expiring soon."),
            Asset(asset_code="AST-2009", asset_name='LG UltraWide 34"', asset_category=AssetCategory.MONITOR, brand="LG", model="34WN80C-B", serial_number="SN-LGU-778231", purchase_date=date(2025, 4, 5), purchase_price=Decimal("46500.00"), warranty_expiry_date=date(2028, 4, 5), asset_status=AssetStatus.AVAILABLE, assigned_employee_id=None, notes="Stored in Bengaluru IT cabinet."),
            Asset(asset_code="AST-2010", asset_name="Ubiquiti UniFi Dream Pro", asset_category=AssetCategory.NETWORKING_EQUIPMENT, brand="Ubiquiti", model="UDM-Pro", serial_number="SN-UDM-209384", purchase_date=date(2023, 12, 22), purchase_price=Decimal("42000.00"), warranty_expiry_date=date(2026, 12, 22), asset_status=AssetStatus.ASSIGNED, assigned_employee_id=employees[4].id, notes="Core office gateway managed by Finance/IT. Warranty expiring soon."),
            Asset(asset_code="AST-2011", asset_name="Logitech MX Master 3S", asset_category=AssetCategory.ACCESSORIES, brand="Logitech", model="MX Master 3S", serial_number="SN-LMX-501294", purchase_date=date(2025, 8, 14), purchase_price=Decimal("9995.00"), warranty_expiry_date=date(2027, 8, 14), asset_status=AssetStatus.AVAILABLE, assigned_employee_id=None, notes="Brand new spare wireless mouse."),
            Asset(asset_code="AST-2012", asset_name="APC Back-UPS 1100VA", asset_category=AssetCategory.OTHER, brand="APC", model="BX1100C-IN", serial_number="SN-APC-881203", purchase_date=date(2021, 10, 10), purchase_price=Decimal("8200.00"), warranty_expiry_date=date(2023, 10, 10), asset_status=AssetStatus.RETIRED, assigned_employee_id=None, notes="Decommissioned due to degraded battery capacity."),
        ]
        db.add_all(assets)
        db.flush()

        db.add_all([
            AssetAssignmentHistory(asset_id=assets[0].id, employee_id=employees[0].id, action=AssignmentAction.ASSIGNED, performed_by_user_id=admin.id, notes="Initial onboarding laptop issuance."),
            AssetAssignmentHistory(asset_id=assets[1].id, employee_id=employees[1].id, action=AssignmentAction.ASSIGNED, performed_by_user_id=admin.id, notes="Assigned for frontend development."),
            AssetAssignmentHistory(asset_id=assets[3].id, employee_id=employees[3].id, action=AssignmentAction.ASSIGNED, performed_by_user_id=manager.id, notes="Design workstation setup."),
            AssetAssignmentHistory(asset_id=assets[5].id, employee_id=employees[2].id, action=AssignmentAction.ASSIGNED, performed_by_user_id=manager.id, notes="Mobile QA device handoff."),
            AssetAssignmentHistory(asset_id=assets[7].id, employee_id=employees[0].id, action=AssignmentAction.ASSIGNED, performed_by_user_id=admin.id, notes="Paired external 4K monitor."),
            AssetAssignmentHistory(asset_id=assets[9].id, employee_id=employees[4].id, action=AssignmentAction.ASSIGNED, performed_by_user_id=admin.id, notes="Assigned network admin responsibility."),
            AssetAssignmentHistory(asset_id=assets[2].id, employee_id=employees[5].id, action=AssignmentAction.ASSIGNED, performed_by_user_id=admin.id, notes="Previously issued to Operations."),
            AssetAssignmentHistory(asset_id=assets[2].id, employee_id=employees[5].id, action=AssignmentAction.UNASSIGNED, performed_by_user_id=admin.id, notes="Returned upon employee offboarding."),
        ])

        subs = [
            Subscription(subscription_name="Google Workspace Business", service_provider="Google", subscription_category=SubscriptionCategory.PRODUCTIVITY_SOFTWARE, subscription_cost=Decimal("10000.00"), billing_cycle=BillingCycle.MONTHLY, subscription_start_date=date(2025, 1, 1), next_renewal_date=date(2026, 12, 24), total_licenses=25, used_licenses=22, subscription_status=SubscriptionStatus.ACTIVE, auto_renewal=True, notes="Corporate email, Drive, and Meet for all teams."),
            Subscription(subscription_name="GitHub Team", service_provider="GitHub", subscription_category=SubscriptionCategory.DEVELOPER_TOOLS, subscription_cost=Decimal("24000.00"), billing_cycle=BillingCycle.YEARLY, subscription_start_date=date(2025, 1, 5), next_renewal_date=date(2027, 1, 5), total_licenses=20, used_licenses=12, subscription_status=SubscriptionStatus.ACTIVE, auto_renewal=True, notes="Source control and CI/CD workflows."),
            Subscription(subscription_name="AWS Cloud Hosting", service_provider="Amazon Web Services", subscription_category=SubscriptionCategory.CLOUD_INFRASTRUCTURE, subscription_cost=Decimal("30000.00"), billing_cycle=BillingCycle.QUARTERLY, subscription_start_date=date(2025, 1, 1), next_renewal_date=date(2027, 1, 1), total_licenses=10, used_licenses=9, subscription_status=SubscriptionStatus.ACTIVE, auto_renewal=True, notes="Production EC2, RDS, and S3 infrastructure."),
            Subscription(subscription_name="OpenAI API Credits", service_provider="OpenAI", subscription_category=SubscriptionCategory.ARTIFICIAL_INTELLIGENCE, subscription_cost=Decimal("18000.00"), billing_cycle=BillingCycle.MONTHLY, subscription_start_date=date(2025, 6, 18), next_renewal_date=date(2026, 12, 18), total_licenses=10, used_licenses=4, subscription_status=SubscriptionStatus.ACTIVE, auto_renewal=True, notes="Internal AI assistant & OCR experimentation (underutilized)."),
            Subscription(subscription_name="Slack Pro", service_provider="Salesforce", subscription_category=SubscriptionCategory.COMMUNICATION, subscription_cost=Decimal("15000.00"), billing_cycle=BillingCycle.HALF_YEARLY, subscription_start_date=date(2025, 1, 10), next_renewal_date=date(2027, 1, 10), total_licenses=30, used_licenses=11, subscription_status=SubscriptionStatus.ACTIVE, auto_renewal=False, notes="Team messaging. Several unused seats after team consolidation."),
            Subscription(subscription_name="Figma Organization", service_provider="Figma", subscription_category=SubscriptionCategory.PRODUCTIVITY_SOFTWARE, subscription_cost=Decimal("12000.00"), billing_cycle=BillingCycle.MONTHLY, subscription_start_date=date(2025, 3, 15), next_renewal_date=date(2027, 1, 15), total_licenses=8, used_licenses=3, subscription_status=SubscriptionStatus.ACTIVE, auto_renewal=True, notes="Design collaboration tool — review seat allocation."),
            Subscription(subscription_name="Cloudflare Pro & Domains", service_provider="Cloudflare", subscription_category=SubscriptionCategory.DOMAIN_AND_HOSTING, subscription_cost=Decimal("18000.00"), billing_cycle=BillingCycle.YEARLY, subscription_start_date=date(2025, 5, 1), next_renewal_date=date(2027, 5, 1), total_licenses=5, used_licenses=5, subscription_status=SubscriptionStatus.ACTIVE, auto_renewal=True, notes="DNS, SSL, and WAF for company domains."),
            Subscription(subscription_name="1Password Business", service_provider="1Password", subscription_category=SubscriptionCategory.SECURITY, subscription_cost=Decimal("9600.00"), billing_cycle=BillingCycle.YEARLY, subscription_start_date=date(2024, 8, 1), next_renewal_date=date(2025, 8, 1), total_licenses=15, used_licenses=10, subscription_status=SubscriptionStatus.EXPIRED, auto_renewal=False, notes="Replaced by centralized SSO vault; pending archive."),
            Subscription(subscription_name="Legacy Jira Server", service_provider="Atlassian", subscription_category=SubscriptionCategory.DEVELOPER_TOOLS, subscription_cost=Decimal("14000.00"), billing_cycle=BillingCycle.QUARTERLY, subscription_start_date=date(2024, 4, 1), next_renewal_date=date(2025, 4, 1), total_licenses=20, used_licenses=0, subscription_status=SubscriptionStatus.CANCELLED, auto_renewal=False, notes="Migrated to lightweight issue tracker."),
        ]
        db.add_all(subs)
        db.flush()

        db.add_all([
            SubscriptionRenewalHistory(subscription_id=subs[0].id, previous_renewal_date=date(2026, 11, 24), new_renewal_date=date(2026, 12, 24), cost_at_renewal=Decimal("10000.00"), billing_cycle=BillingCycle.MONTHLY, renewed_by_user_id=admin.id),
            SubscriptionRenewalHistory(subscription_id=subs[1].id, previous_renewal_date=date(2026, 1, 5), new_renewal_date=date(2027, 1, 5), cost_at_renewal=Decimal("24000.00"), billing_cycle=BillingCycle.YEARLY, renewed_by_user_id=admin.id),
            SubscriptionRenewalHistory(subscription_id=subs[2].id, previous_renewal_date=date(2026, 10, 1), new_renewal_date=date(2027, 1, 1), cost_at_renewal=Decimal("30000.00"), billing_cycle=BillingCycle.QUARTERLY, renewed_by_user_id=manager.id),
            SubscriptionRenewalHistory(subscription_id=subs[4].id, previous_renewal_date=date(2026, 7, 10), new_renewal_date=date(2027, 1, 10), cost_at_renewal=Decimal("15000.00"), billing_cycle=BillingCycle.HALF_YEARLY, renewed_by_user_id=manager.id),
        ])

        db.add(
            BudgetSettings(
                monthly_budget_inr=Decimal("50000.00"),
                notes="FY 2026-27 target monthly software & cloud subscription budget.",
                updated_by_user_id=admin.id,
            )
        )
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()
