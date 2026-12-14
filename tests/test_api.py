from datetime import date, timedelta
from decimal import Decimal
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

BACKEND_DIR = Path(__file__).resolve().parents[1] / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.database import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.models import BillingCycle, User, UserRole  # noqa: E402
from app.security import hash_password  # noqa: E402
from app.services.calculations import (  # noqa: E402
    calculate_annual_equivalent,
    calculate_license_metrics,
    calculate_monthly_equivalent,
    calculate_next_renewal_date,
    today_ist,
)


def _login(client: TestClient, email: str, password: str) -> dict[str, str]:
    res = client.post("/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.text
    token = res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture()
def client():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    # Seed RBAC test users
    db = TestingSessionLocal()
    db.add_all(
        [
            User(
                full_name="Admin User",
                email="admin@example.com",
                password_hash=hash_password("Admin@123"),
                role=UserRole.ADMIN,
                is_active=True,
            ),
            User(
                full_name="Manager User",
                email="manager@example.com",
                password_hash=hash_password("Manager@123"),
                role=UserRole.MANAGER,
                is_active=True,
            ),
            User(
                full_name="Viewer User",
                email="viewer@example.com",
                password_hash=hash_password("Viewer@123"),
                role=UserRole.VIEWER,
                is_active=True,
            ),
        ]
    )
    db.commit()
    db.close()

    def override_get_db():
        session = TestingSessionLocal()
        try:
            yield session
        finally:
            session.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=engine)


def test_expense_and_license_calculations():
    assert calculate_monthly_equivalent(Decimal("10000"), BillingCycle.MONTHLY) == Decimal("10000.00")
    assert calculate_annual_equivalent(Decimal("10000"), BillingCycle.MONTHLY) == Decimal("120000.00")
    assert calculate_monthly_equivalent(Decimal("24000"), BillingCycle.YEARLY) == Decimal("2000.00")
    assert calculate_annual_equivalent(Decimal("24000"), BillingCycle.YEARLY) == Decimal("24000.00")
    assert calculate_monthly_equivalent(Decimal("30000"), BillingCycle.QUARTERLY) == Decimal("10000.00")
    assert calculate_annual_equivalent(Decimal("30000"), BillingCycle.QUARTERLY) == Decimal("120000.00")
    assert calculate_monthly_equivalent(Decimal("15000"), BillingCycle.HALF_YEARLY) == Decimal("2500.00")
    assert calculate_annual_equivalent(Decimal("15000"), BillingCycle.HALF_YEARLY) == Decimal("30000.00")

    unused, pct, under, unused_cost = calculate_license_metrics(Decimal("10000.00"), 20, 12)
    assert (unused, pct, under, unused_cost) == (8, Decimal("60.00"), False, Decimal("4000.00"))

    unused, pct, under, unused_cost = calculate_license_metrics(Decimal("10000.00"), 10, 4)
    assert (unused, pct, under, unused_cost) == (6, Decimal("40.00"), True, Decimal("6000.00"))


def test_calendar_renewal_dates():
    start = date(2027, 1, 15)
    assert calculate_next_renewal_date(start, BillingCycle.MONTHLY) == date(2027, 2, 15)
    assert calculate_next_renewal_date(start, BillingCycle.QUARTERLY) == date(2027, 4, 15)
    assert calculate_next_renewal_date(start, BillingCycle.HALF_YEARLY) == date(2027, 7, 15)
    assert calculate_next_renewal_date(start, BillingCycle.YEARLY) == date(2028, 1, 15)


def test_auth_and_rbac(client: TestClient):
    # Unauthenticated requests rejected
    assert client.get("/employees").status_code == 401
    assert client.get("/assets").status_code == 401
    assert client.get("/dashboard/summary").status_code == 401

    # Invalid login
    assert (
        client.post("/auth/login", json={"email": "admin@example.com", "password": "wrong"}).status_code
        == 401
    )

    viewer_headers = _login(client, "viewer@example.com", "Viewer@123")
    manager_headers = _login(client, "manager@example.com", "Manager@123")
    admin_headers = _login(client, "admin@example.com", "Admin@123")

    # /auth/me works
    assert client.get("/auth/me", headers=viewer_headers).json()["role"] == "viewer"

    # Viewer can read but cannot mutate
    assert client.get("/employees", headers=viewer_headers).status_code == 200
    assert (
        client.post(
            "/employees",
            headers=viewer_headers,
            json={
                "employee_id": "EMP-X",
                "employee_name": "Test",
                "email": "test@example.com",
                "department": "Eng",
            },
        ).status_code
        == 403
    )

    # Manager cannot update admin-only budget
    assert (
        client.patch(
            "/budget",
            headers=manager_headers,
            json={"monthly_budget_inr": 75000},
        ).status_code
        == 403
    )

    # Admin can update budget
    res = client.patch(
        "/budget",
        headers=admin_headers,
        json={"monthly_budget_inr": 75000, "notes": "Updated FY budget"},
    )
    assert res.status_code == 200
    assert Decimal(res.json()["monthly_budget_inr"]) == Decimal("75000.00")


def test_employee_asset_history_qr_and_exports(client: TestClient):
    admin = _login(client, "admin@example.com", "Admin@123")
    manager = _login(client, "manager@example.com", "Manager@123")

    emp = client.post(
        "/employees",
        headers=admin,
        json={
            "employee_id": "EMP-001",
            "employee_name": "Aarav Sharma",
            "email": "aarav@example.com",
            "department": "Engineering",
            "employment_status": "Active",
        },
    ).json()

    inactive_emp = client.post(
        "/employees",
        headers=admin,
        json={
            "employee_id": "EMP-002",
            "employee_name": "Kavya Rao",
            "email": "kavya@example.com",
            "department": "Ops",
            "employment_status": "Inactive",
        },
    ).json()

    asset = client.post(
        "/assets",
        headers=manager,
        json={
            "asset_code": "AST-101",
            "asset_name": "MacBook Pro",
            "asset_category": "Laptop",
            "brand": "Apple",
            "model": "M3 Pro",
            "serial_number": "SN-101",
            "purchase_date": "2025-01-01",
            "purchase_price": 180000,
            "warranty_expiry_date": (today_ist() + timedelta(days=10)).isoformat(),
        },
    ).json()

    assert asset["asset_status"] == "Available"
    assert (
        client.post(
            f"/assets/{asset['id']}/assign",
            headers=manager,
            json={"employee_id": inactive_emp["id"]},
        ).status_code
        == 400
    )

    assert (
        client.post(
            f"/assets/{asset['id']}/assign",
            headers=manager,
            json={"employee_id": emp["id"]},
        ).status_code
        == 200
    )
    assert client.post(f"/assets/{asset['id']}/unassign", headers=manager).status_code == 200

    # Assignment history recorded both Assigned and Unassigned
    history = client.get(f"/assets/{asset['id']}/history", headers=admin)
    assert history.status_code == 200
    assert len(history.json()) == 2
    assert {h["action"] for h in history.json()} == {"Assigned", "Unassigned"}

    # QR code returns PNG image
    qr = client.get(f"/assets/{asset['id']}/qrcode", headers=admin)
    assert qr.status_code == 200
    assert qr.headers["content-type"] == "image/png"
    assert len(qr.content) > 100

    # CSV exports
    emp_csv = client.get("/export/employees.csv", headers=admin)
    assert emp_csv.status_code == 200
    assert "Employee ID" in emp_csv.text and "EMP-001" in emp_csv.text

    asset_csv = client.get("/export/assets.csv", headers=admin)
    assert asset_csv.status_code == 200
    assert "Asset ID" in asset_csv.text and "AST-101" in asset_csv.text


def test_subscriptions_history_budget_insights_and_reminders(client: TestClient):
    admin = _login(client, "admin@example.com", "Admin@123")
    as_of = today_ist()

    client.patch("/budget", headers=admin, json={"monthly_budget_inr": 10000})

    sub1 = client.post(
        "/subscriptions",
        headers=admin,
        json={
            "subscription_name": "OpenAI API",
            "service_provider": "OpenAI",
            "subscription_category": "Artificial Intelligence",
            "subscription_cost": 12000,
            "billing_cycle": "Monthly",
            "subscription_start_date": "2025-01-01",
            "next_renewal_date": (as_of + timedelta(days=5)).isoformat(),
            "total_licenses": 10,
            "used_licenses": 4,
            "subscription_status": "Active",
            "auto_renewal": True,
        },
    ).json()

    # Renew records renewal history
    renewed = client.post(f"/subscriptions/{sub1['id']}/renew", headers=admin)
    assert renewed.status_code == 200

    sub_history = client.get(f"/subscriptions/{sub1['id']}/history", headers=admin)
    assert sub_history.status_code == 200
    assert len(sub_history.json()) == 1
    assert sub_history.json()[0]["billing_cycle"] == "Monthly"

    # Budget vs expense detects over-budget (12000 > 10000)
    bve = client.get("/dashboard/budget-vs-expense", headers=admin).json()
    assert bve["is_over_budget"] is True
    assert Decimal(bve["actual_monthly_expense_inr"]) == Decimal("12000.00")

    # Optimization recommendations include underutilized seat alert
    recs = client.get("/dashboard/recommendations", headers=admin).json()
    assert len(recs["recommendations"]) >= 1
    assert Decimal(recs["total_estimated_monthly_savings_inr"]) > Decimal("0")

    # Reminder endpoint runs gracefully in dry-run preview mode when SMTP is unconfigured
    reminder = client.post("/reminders/send-upcoming", headers=admin, json={})
    assert reminder.status_code == 200
    assert reminder.json()["mode"] == "dry_run_preview"

    # Subscriptions CSV export
    csv_res = client.get("/export/subscriptions.csv", headers=admin)
    assert csv_res.status_code == 200
    assert "OpenAI API" in csv_res.text


def test_ist_30_day_window_boundaries(client: TestClient):
    admin = _login(client, "admin@example.com", "Admin@123")
    as_of = today_ist()

    # Subscriptions: yesterday (-1d), today (0d), day 30, day 31, and expired within 30d
    cases = [
        ("Past Sub", as_of - timedelta(days=1), "Active"),
        ("Today Sub", as_of, "Active"),
        ("Day 30 Sub", as_of + timedelta(days=30), "Active"),
        ("Day 31 Sub", as_of + timedelta(days=31), "Active"),
        ("Expired Inside", as_of + timedelta(days=5), "Expired"),
    ]
    for name, renewal_dt, sub_status in cases:
        res = client.post(
            "/subscriptions",
            headers=admin,
            json={
                "subscription_name": name,
                "service_provider": "TestCo",
                "subscription_category": "Other",
                "subscription_cost": 1000,
                "billing_cycle": "Monthly",
                "subscription_start_date": "2024-01-01",
                "next_renewal_date": renewal_dt.isoformat(),
                "total_licenses": 5,
                "used_licenses": 5,
                "subscription_status": sub_status,
                "auto_renewal": True,
            },
        )
        assert res.status_code == 201, res.text

    # Assets: warranty day 0, day 30, day 31, and Retired inside 30d
    asset_cases = [
        ("AST-D0", as_of, False),
        ("AST-D30", as_of + timedelta(days=30), False),
        ("AST-D31", as_of + timedelta(days=31), False),
        ("AST-RET", as_of + timedelta(days=5), True),
    ]
    for code, exp_dt, retire in asset_cases:
        res = client.post(
            "/assets",
            headers=admin,
            json={
                "asset_code": code,
                "asset_name": code,
                "asset_category": "Laptop",
                "brand": "Dell",
                "model": "XPS",
                "serial_number": f"SN-{code}",
                "purchase_date": "2024-01-01",
                "purchase_price": 50000,
                "warranty_expiry_date": exp_dt.isoformat(),
            },
        )
        assert res.status_code == 201
        if retire:
            patch_res = client.patch(
                f"/assets/{res.json()['id']}",
                headers=admin,
                json={"asset_status": "Retired"},
            )
            assert patch_res.status_code == 200

    summary = client.get("/dashboard/summary", headers=admin).json()
    assert summary["subscriptions_renewing_within_30_days"] == 2
    assert summary["assets_with_warranty_expiring_within_30_days"] == 2

    upcoming = client.get("/dashboard/upcoming-renewals", headers=admin).json()
    assert [s["subscription_name"] for s in upcoming["upcoming_renewals"]] == [
        "Today Sub",
        "Day 30 Sub",
    ]
    assert [a["asset_code"] for a in upcoming["expiring_warranties"]] == ["AST-D0", "AST-D30"]


def test_calendar_edge_cases_decimal_precision_and_state_guards(client: TestClient):
    # Month-end & leap-year calendar renewals
    assert calculate_next_renewal_date(date(2026, 1, 31), BillingCycle.MONTHLY) == date(2026, 2, 28)
    assert calculate_next_renewal_date(date(2024, 2, 29), BillingCycle.YEARLY) == date(2025, 2, 28)

    # Decimal precision (10000 / 12 = 833.33; 1/3 unused -> 277.78)
    monthly = calculate_monthly_equivalent(Decimal("10000"), BillingCycle.YEARLY)
    assert monthly == Decimal("833.33")
    unused, pct, under, unused_cost = calculate_license_metrics(monthly, 3, 2)
    assert (unused, pct, under, unused_cost) == (1, Decimal("66.67"), False, Decimal("277.78"))

    admin = _login(client, "admin@example.com", "Admin@123")

    emp = client.post(
        "/employees",
        headers=admin,
        json={
            "employee_id": "EMP-G1",
            "employee_name": "Guard Test",
            "email": "guard@example.com",
            "department": "IT",
        },
    ).json()
    asset = client.post(
        "/assets",
        headers=admin,
        json={
            "asset_code": "AST-G1",
            "asset_name": "Guard Asset",
            "asset_category": "Monitor",
            "brand": "LG",
            "model": "27UK",
            "serial_number": "SN-G1",
            "purchase_date": "2025-01-01",
            "purchase_price": 45000,
            "warranty_expiry_date": "2027-01-01",
        },
    ).json()

    # Cannot set Assigned via PATCH without employee
    assert (
        client.patch(
            f"/assets/{asset['id']}", headers=admin, json={"asset_status": "Assigned"}
        ).status_code
        == 400
    )

    # Explicit nulls on non-nullable PATCH fields must return 422 (never 500)
    assert (
        client.patch(f"/assets/{asset['id']}", headers=admin, json={"asset_code": None}).status_code
        == 422
    )
    assert (
        client.patch(
            f"/employees/{emp['id']}", headers=admin, json={"employee_id": None}
        ).status_code
        == 422
    )

    # Assign, then transition to Under Maintenance -> auto-unassigns & records history
    assert (
        client.post(
            f"/assets/{asset['id']}/assign", headers=admin, json={"employee_id": emp["id"]}
        ).status_code
        == 200
    )
    maint = client.patch(
        f"/assets/{asset['id']}", headers=admin, json={"asset_status": "Under Maintenance"}
    )
    assert maint.status_code == 200
    assert maint.json()["assigned_employee_id"] is None

    hist = client.get(f"/assets/{asset['id']}/history", headers=admin).json()
    assert [h["action"] for h in hist] == ["Unassigned", "Assigned"]


def test_negative_invalid_asset_assignments_and_unassign(client: TestClient):
    admin = _login(client, "admin@example.com", "Admin@123")

    active_1 = client.post(
        "/employees",
        headers=admin,
        json={
            "employee_id": "EMP-A1",
            "employee_name": "Active One",
            "email": "active1@example.com",
            "department": "Engineering",
            "employment_status": "Active",
        },
    ).json()
    active_2 = client.post(
        "/employees",
        headers=admin,
        json={
            "employee_id": "EMP-A2",
            "employee_name": "Active Two",
            "email": "active2@example.com",
            "department": "Product",
            "employment_status": "Active",
        },
    ).json()

    asset = client.post(
        "/assets",
        headers=admin,
        json={
            "asset_code": "AST-NEG-1",
            "asset_name": "Negative Test Laptop",
            "asset_category": "Laptop",
            "brand": "Lenovo",
            "model": "T14",
            "serial_number": "SN-NEG-1",
            "purchase_date": "2025-01-01",
            "purchase_price": 95000,
            "warranty_expiry_date": "2028-01-01",
        },
    ).json()

    # Cannot unassign an Available (unassigned) asset
    assert client.post(f"/assets/{asset['id']}/unassign", headers=admin).status_code == 400

    # Cannot assign to a non-existent employee
    assert (
        client.post(
            f"/assets/{asset['id']}/assign", headers=admin, json={"employee_id": 99999}
        ).status_code
        == 404
    )

    # Assign to active_1 succeeds, then assigning to active_2 must fail (no multi-assignment)
    assert (
        client.post(
            f"/assets/{asset['id']}/assign", headers=admin, json={"employee_id": active_1["id"]}
        ).status_code
        == 200
    )
    assert (
        client.post(
            f"/assets/{asset['id']}/assign", headers=admin, json={"employee_id": active_2["id"]}
        ).status_code
        == 400
    )

    # Move to Under Maintenance -> cannot assign
    assert (
        client.patch(
            f"/assets/{asset['id']}", headers=admin, json={"asset_status": "Under Maintenance"}
        ).status_code
        == 200
    )
    assert (
        client.post(
            f"/assets/{asset['id']}/assign", headers=admin, json={"employee_id": active_2["id"]}
        ).status_code
        == 400
    )

    # Move to Retired -> cannot assign
    assert (
        client.patch(
            f"/assets/{asset['id']}", headers=admin, json={"asset_status": "Retired"}
        ).status_code
        == 200
    )
    assert (
        client.post(
            f"/assets/{asset['id']}/assign", headers=admin, json={"employee_id": active_2["id"]}
        ).status_code
        == 400
    )


def test_negative_date_price_and_license_bounds(client: TestClient):
    admin = _login(client, "admin@example.com", "Admin@123")

    # Asset bounds on POST: purchase_price <= 0, warranty < purchase_date
    for bad_price in (0, -500):
        res = client.post(
            "/assets",
            headers=admin,
            json={
                "asset_code": "AST-BAD-P",
                "asset_name": "Bad Price",
                "asset_category": "Laptop",
                "brand": "Dell",
                "model": "Lat",
                "serial_number": "SN-BP",
                "purchase_date": "2025-05-01",
                "purchase_price": bad_price,
                "warranty_expiry_date": "2026-05-01",
            },
        )
        assert res.status_code == 422

    bad_warranty = client.post(
        "/assets",
        headers=admin,
        json={
            "asset_code": "AST-BAD-W",
            "asset_name": "Bad Warranty",
            "asset_category": "Laptop",
            "brand": "Dell",
            "model": "Lat",
            "serial_number": "SN-BW",
            "purchase_date": "2025-05-01",
            "purchase_price": 50000,
            "warranty_expiry_date": "2025-04-30",
        },
    )
    assert bad_warranty.status_code == 422

    # Valid asset -> PATCH invalid purchase_price & invalid warranty date
    good_asset = client.post(
        "/assets",
        headers=admin,
        json={
            "asset_code": "AST-BND-1",
            "asset_name": "Bound Asset",
            "asset_category": "Laptop",
            "brand": "Dell",
            "model": "Lat",
            "serial_number": "SN-BND-1",
            "purchase_date": "2025-05-01",
            "purchase_price": 50000,
            "warranty_expiry_date": "2027-05-01",
        },
    ).json()
    assert (
        client.patch(
            f"/assets/{good_asset['id']}", headers=admin, json={"purchase_price": 0}
        ).status_code
        == 422
    )
    assert (
        client.patch(
            f"/assets/{good_asset['id']}",
            headers=admin,
            json={"warranty_expiry_date": "2025-04-01"},
        ).status_code
        == 400
    )

    # Subscription bounds on POST
    base_sub = {
        "subscription_name": "Bound Sub",
        "service_provider": "Vendor",
        "subscription_category": "Developer Tools",
        "subscription_cost": 1000,
        "billing_cycle": "Monthly",
        "subscription_start_date": "2025-05-01",
        "next_renewal_date": "2025-06-01",
        "total_licenses": 10,
        "used_licenses": 5,
    }
    assert (
        client.post("/subscriptions", headers=admin, json={**base_sub, "subscription_cost": 0}).status_code
        == 422
    )
    assert (
        client.post("/subscriptions", headers=admin, json={**base_sub, "total_licenses": 0}).status_code
        == 422
    )
    assert (
        client.post("/subscriptions", headers=admin, json={**base_sub, "used_licenses": -1}).status_code
        == 422
    )
    assert (
        client.post("/subscriptions", headers=admin, json={**base_sub, "used_licenses": 11}).status_code
        == 422
    )
    assert (
        client.post(
            "/subscriptions",
            headers=admin,
            json={**base_sub, "next_renewal_date": "2025-04-30"},
        ).status_code
        == 422
    )

    # Create valid subscription, then violate bounds on PATCH & renew when Cancelled
    good_sub = client.post("/subscriptions", headers=admin, json=base_sub).json()
    assert (
        client.patch(
            f"/subscriptions/{good_sub['id']}", headers=admin, json={"used_licenses": 15}
        ).status_code
        == 400
    )
    assert (
        client.patch(
            f"/subscriptions/{good_sub['id']}", headers=admin, json={"total_licenses": 3}
        ).status_code
        == 400
    )
    assert (
        client.patch(
            f"/subscriptions/{good_sub['id']}",
            headers=admin,
            json={"next_renewal_date": "2025-01-01"},
        ).status_code
        == 400
    )
    assert (
        client.patch(
            f"/subscriptions/{good_sub['id']}", headers=admin, json={"used_licenses": None}
        ).status_code
        == 422
    )
    assert (
        client.patch(
            f"/subscriptions/{good_sub['id']}", headers=admin, json={"subscription_status": "Cancelled"}
        ).status_code
        == 200
    )
    assert client.post(f"/subscriptions/{good_sub['id']}/renew", headers=admin).status_code == 400


def test_negative_duplicate_keys_and_404_routes(client: TestClient):
    admin = _login(client, "admin@example.com", "Admin@123")

    emp1 = client.post(
        "/employees",
        headers=admin,
        json={
            "employee_id": "EMP-DUP-1",
            "employee_name": "First",
            "email": "first@example.com",
            "department": "IT",
        },
    ).json()
    emp2 = client.post(
        "/employees",
        headers=admin,
        json={
            "employee_id": "EMP-DUP-2",
            "employee_name": "Second",
            "email": "second@example.com",
            "department": "IT",
        },
    ).json()

    # Case-insensitive duplicate employee_id and email on POST
    assert (
        client.post(
            "/employees",
            headers=admin,
            json={
                "employee_id": "emp-dup-1",
                "employee_name": "Dup",
                "email": "other@example.com",
                "department": "IT",
            },
        ).status_code
        == 409
    )
    assert (
        client.post(
            "/employees",
            headers=admin,
            json={
                "employee_id": "EMP-DUP-3",
                "employee_name": "Dup",
                "email": "FIRST@example.com",
                "department": "IT",
            },
        ).status_code
        == 409
    )
    # Duplicate employee_id / email on PATCH
    assert (
        client.patch(
            f"/employees/{emp2['id']}", headers=admin, json={"employee_id": "emp-dup-1"}
        ).status_code
        == 409
    )
    assert (
        client.patch(
            f"/employees/{emp2['id']}", headers=admin, json={"email": "FIRST@example.com"}
        ).status_code
        == 409
    )

    # Case-insensitive duplicate asset_code on POST & PATCH
    a1 = client.post(
        "/assets",
        headers=admin,
        json={
            "asset_code": "AST-DUP-1",
            "asset_name": "One",
            "asset_category": "Monitor",
            "brand": "LG",
            "model": "27",
            "serial_number": "SN-1",
            "purchase_date": "2025-01-01",
            "purchase_price": 25000,
            "warranty_expiry_date": "2027-01-01",
        },
    ).json()
    a2 = client.post(
        "/assets",
        headers=admin,
        json={
            "asset_code": "AST-DUP-2",
            "asset_name": "Two",
            "asset_category": "Monitor",
            "brand": "LG",
            "model": "27",
            "serial_number": "SN-2",
            "purchase_date": "2025-01-01",
            "purchase_price": 25000,
            "warranty_expiry_date": "2027-01-01",
        },
    ).json()
    assert (
        client.post(
            "/assets",
            headers=admin,
            json={
                "asset_code": "ast-dup-1",
                "asset_name": "Dup",
                "asset_category": "Monitor",
                "brand": "LG",
                "model": "27",
                "serial_number": "SN-3",
                "purchase_date": "2025-01-01",
                "purchase_price": 25000,
                "warranty_expiry_date": "2027-01-01",
            },
        ).status_code
        == 409
    )
    assert (
        client.patch(f"/assets/{a2['id']}", headers=admin, json={"asset_code": "ast-dup-1"}).status_code
        == 409
    )
    assert emp1["id"] != emp2["id"] and a1["id"] != a2["id"]

    # 404s for non-existent IDs across all resources
    for path in (
        "/employees/99999",
        "/assets/99999",
        "/assets/99999/history",
        "/assets/99999/qrcode",
        "/subscriptions/99999",
        "/subscriptions/99999/history",
    ):
        assert client.get(path, headers=admin).status_code == 404, path

    assert (
        client.patch("/employees/99999", headers=admin, json={"department": "Finance"}).status_code
        == 404
    )
    assert (
        client.patch("/assets/99999", headers=admin, json={"notes": "Missing"}).status_code == 404
    )
    assert client.post("/assets/99999/unassign", headers=admin).status_code == 404
    assert (
        client.patch("/subscriptions/99999", headers=admin, json={"notes": "Missing"}).status_code
        == 404
    )
    assert client.post("/subscriptions/99999/renew", headers=admin).status_code == 404

    # Invalid non-integer resource IDs return 422
    assert client.get("/assets/not-an-id", headers=admin).status_code == 422
    assert client.get("/subscriptions/abc", headers=admin).status_code == 422


def test_api_month_end_renewals_and_status_exclusions(client: TestClient):
    admin = _login(client, "admin@example.com", "Admin@123")
    as_of = today_ist()

    # Month-end API renewal clamping across Monthly, Quarterly, Half-Yearly, Yearly
    sub_m = client.post(
        "/subscriptions",
        headers=admin,
        json={
            "subscription_name": "Month-End Monthly",
            "service_provider": "TestCo",
            "subscription_category": "Other",
            "subscription_cost": 1200,
            "billing_cycle": "Monthly",
            "subscription_start_date": "2026-01-01",
            "next_renewal_date": "2026-01-31",
            "total_licenses": 10,
            "used_licenses": 10,
            "subscription_status": "Active",
        },
    ).json()
    r1 = client.post(f"/subscriptions/{sub_m['id']}/renew", headers=admin)
    assert r1.status_code == 200 and r1.json()["next_renewal_date"] == "2026-02-28"
    r2 = client.post(f"/subscriptions/{sub_m['id']}/renew", headers=admin)
    assert r2.status_code == 200 and r2.json()["next_renewal_date"] == "2026-03-28"

    sub_q = client.post(
        "/subscriptions",
        headers=admin,
        json={
            "subscription_name": "Month-End Quarterly",
            "service_provider": "TestCo",
            "subscription_category": "Other",
            "subscription_cost": 3000,
            "billing_cycle": "Quarterly",
            "subscription_start_date": "2026-01-01",
            "next_renewal_date": "2026-11-30",
            "total_licenses": 10,
            "used_licenses": 10,
            "subscription_status": "Active",
        },
    ).json()
    rq = client.post(f"/subscriptions/{sub_q['id']}/renew", headers=admin)
    assert rq.status_code == 200 and rq.json()["next_renewal_date"] == "2027-02-28"

    # Expired & Cancelled subscriptions with renewals inside 30d + unused licenses MUST be excluded
    # from expenses, unused license metrics, and upcoming renewals
    for sub_status in ("Expired", "Cancelled"):
        res = client.post(
            "/subscriptions",
            headers=admin,
            json={
                "subscription_name": f"{sub_status} Noise",
                "service_provider": "NoiseCo",
                "subscription_category": "Security",
                "subscription_cost": 50000,
                "billing_cycle": "Monthly",
                "subscription_start_date": "2024-01-01",
                "next_renewal_date": (as_of + timedelta(days=3)).isoformat(),
                "total_licenses": 20,
                "used_licenses": 0,
                "subscription_status": sub_status,
            },
        )
        assert res.status_code == 201

    summary = client.get("/dashboard/summary", headers=admin).json()
    assert summary["active_software_subscriptions"] == 2
    assert Decimal(summary["estimated_monthly_subscription_expenses"]) == Decimal("2200.00")
    assert Decimal(summary["estimated_annual_subscription_expenses"]) == Decimal("26400.00")
    assert summary["total_unused_software_licenses"] == 0
    assert Decimal(summary["estimated_monthly_unused_license_cost"]) == Decimal("0.00")
    assert summary["subscriptions_renewing_within_30_days"] == 0
