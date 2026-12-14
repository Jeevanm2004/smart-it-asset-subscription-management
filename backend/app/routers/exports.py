import csv
import io

from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models import Asset, Employee, Subscription, User
from app.security import get_current_user
from app.services.calculations import serialize_subscription

router = APIRouter(prefix="/export", tags=["CSV Export"])


def _csv_response(filename: str, headers: list[str], rows: list[list]):
    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(headers)
    writer.writerows(rows)
    buffer.seek(0)
    return StreamingResponse(
        iter([buffer.getvalue()]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/employees.csv")
def export_employees_csv(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    employees = db.execute(select(Employee).order_by(Employee.employee_name.asc())).scalars().all()
    rows = [
        [
            e.employee_id,
            e.employee_name,
            e.email,
            e.department,
            e.employment_status.value,
        ]
        for e in employees
    ]
    return _csv_response(
        "employees.csv",
        ["Employee ID", "Name", "Email", "Department", "Employment Status"],
        rows,
    )


@router.get("/assets.csv")
def export_assets_csv(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    assets = (
        db.execute(
            select(Asset)
            .options(joinedload(Asset.assigned_employee))
            .order_by(Asset.asset_code.asc())
        )
        .scalars()
        .all()
    )
    rows = [
        [
            a.asset_code,
            a.asset_name,
            a.asset_category.value,
            a.brand,
            a.model,
            a.serial_number,
            a.purchase_date.isoformat(),
            str(a.purchase_price),
            a.warranty_expiry_date.isoformat(),
            a.asset_status.value,
            a.assigned_employee.employee_name if a.assigned_employee else "",
            a.notes or "",
        ]
        for a in assets
    ]
    return _csv_response(
        "it_assets.csv",
        [
            "Asset ID",
            "Asset Name",
            "Category",
            "Brand",
            "Model",
            "Serial Number",
            "Purchase Date",
            "Purchase Price (INR)",
            "Warranty Expiry Date",
            "Status",
            "Assigned Employee",
            "Notes",
        ],
        rows,
    )


@router.get("/subscriptions.csv")
def export_subscriptions_csv(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    subs = (
        db.execute(select(Subscription).order_by(Subscription.next_renewal_date.asc()))
        .scalars()
        .all()
    )
    rows = []
    for sub in subs:
        s = serialize_subscription(sub)
        rows.append(
            [
                s["subscription_name"],
                s["service_provider"],
                s["subscription_category"].value,
                str(s["subscription_cost"]),
                s["billing_cycle"].value,
                str(s["monthly_equivalent_cost"]),
                str(s["annual_equivalent_cost"]),
                s["next_renewal_date"].isoformat(),
                s["total_licenses"],
                s["used_licenses"],
                str(s["license_utilization_percent"]),
                str(s["estimated_monthly_unused_cost"]),
                s["subscription_status"].value,
                "Yes" if s["auto_renewal"] else "No",
            ]
        )
    return _csv_response(
        "subscriptions.csv",
        [
            "Subscription Name",
            "Service Provider",
            "Category",
            "Cost (INR)",
            "Billing Cycle",
            "Monthly Equivalent (INR)",
            "Annual Equivalent (INR)",
            "Next Renewal Date",
            "Total Licenses",
            "Used Licenses",
            "Utilization (%)",
            "Est. Monthly Unused Cost (INR)",
            "Status",
            "Auto Renewal",
        ],
        rows,
    )
