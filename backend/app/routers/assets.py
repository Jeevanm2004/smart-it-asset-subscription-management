import io
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import StreamingResponse
import qrcode
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models import (
    Asset,
    AssetAssignmentHistory,
    AssetCategory,
    AssetStatus,
    AssignmentAction,
    Employee,
    EmploymentStatus,
    User,
    UserRole,
)
from app.schemas import (
    AssetAssignRequest,
    AssetAssignmentHistoryRead,
    AssetCreate,
    AssetRead,
    AssetUpdate,
)
from app.security import get_current_user, require_roles

router = APIRouter(prefix="/assets", tags=["IT Assets"])


def _get_asset_or_404(db: Session, asset_id: int) -> Asset:
    asset = db.execute(
        select(Asset)
        .options(joinedload(Asset.assigned_employee))
        .where(Asset.id == asset_id)
    ).scalar_one_or_none()
    if not asset:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"IT Asset with id {asset_id} not found.",
        )
    return asset


@router.post("", response_model=AssetRead, status_code=status.HTTP_201_CREATED)
def create_asset(
    payload: AssetCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN, UserRole.MANAGER)),
):
    duplicate = db.execute(
        select(Asset).where(func.lower(Asset.asset_code) == payload.asset_code.lower())
    ).scalar_one_or_none()
    if duplicate:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Asset ID '{payload.asset_code}' already exists.",
        )

    asset = Asset(
        asset_code=payload.asset_code,
        asset_name=payload.asset_name,
        asset_category=payload.asset_category,
        brand=payload.brand,
        model=payload.model,
        serial_number=payload.serial_number,
        purchase_date=payload.purchase_date,
        purchase_price=payload.purchase_price,
        warranty_expiry_date=payload.warranty_expiry_date,
        asset_status=AssetStatus.AVAILABLE,
        assigned_employee_id=None,
        notes=payload.notes,
    )
    db.add(asset)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Asset ID '{payload.asset_code}' already exists.",
        )
    return _get_asset_or_404(db, asset.id)


@router.get("", response_model=list[AssetRead])
def list_assets(
    category: AssetCategory | None = Query(default=None),
    asset_status: AssetStatus | None = Query(default=None, alias="status"),
    assigned_employee_id: int | None = Query(default=None),
    search: str | None = Query(default=None),
    sort_by: Literal["purchase_price", "purchase_date", "created_at", "asset_name"] = Query(
        default="created_at"
    ),
    sort_order: Literal["asc", "desc"] = Query(default="desc"),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    stmt = select(Asset).options(joinedload(Asset.assigned_employee))

    if category:
        stmt = stmt.where(Asset.asset_category == category)
    if asset_status:
        stmt = stmt.where(Asset.asset_status == asset_status)
    if assigned_employee_id is not None:
        stmt = stmt.where(Asset.assigned_employee_id == assigned_employee_id)
    if search:
        term = f"%{search.strip().lower()}%"
        stmt = stmt.where(
            or_(
                func.lower(Asset.asset_name).like(term),
                func.lower(Asset.asset_code).like(term),
                func.lower(Asset.serial_number).like(term),
            )
        )

    sort_col = {
        "purchase_price": Asset.purchase_price,
        "purchase_date": Asset.purchase_date,
        "created_at": Asset.created_at,
        "asset_name": Asset.asset_name,
    }[sort_by]
    stmt = stmt.order_by(sort_col.asc() if sort_order == "asc" else sort_col.desc())

    return db.execute(stmt).scalars().unique().all()


@router.get("/{asset_id}", response_model=AssetRead)
def get_asset(
    asset_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    return _get_asset_or_404(db, asset_id)


@router.get("/{asset_id}/history", response_model=list[AssetAssignmentHistoryRead])
def get_asset_history(
    asset_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    _get_asset_or_404(db, asset_id)
    rows = (
        db.execute(
            select(AssetAssignmentHistory)
            .options(
                joinedload(AssetAssignmentHistory.employee),
                joinedload(AssetAssignmentHistory.performed_by),
            )
            .where(AssetAssignmentHistory.asset_id == asset_id)
            .order_by(AssetAssignmentHistory.created_at.desc(), AssetAssignmentHistory.id.desc())
        )
        .scalars()
        .all()
    )
    return [
        AssetAssignmentHistoryRead(
            id=row.id,
            asset_id=row.asset_id,
            employee_id=row.employee_id,
            employee_name=row.employee.employee_name if row.employee else None,
            employee_code=row.employee.employee_id if row.employee else None,
            action=row.action,
            performed_by_name=row.performed_by.full_name if row.performed_by else None,
            notes=row.notes,
            created_at=row.created_at,
        )
        for row in rows
    ]


@router.get("/{asset_id}/qrcode")
def get_asset_qrcode(
    asset_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    asset = _get_asset_or_404(db, asset_id)
    payload = (
        f"PayAssured IT Asset\n"
        f"ID: {asset.asset_code}\n"
        f"Name: {asset.asset_name}\n"
        f"Brand/Model: {asset.brand} {asset.model}\n"
        f"Serial: {asset.serial_number}\n"
        f"Status: {asset.asset_status.value}"
    )
    img = qrcode.make(payload)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    buf.seek(0)
    return StreamingResponse(
        buf,
        media_type="image/png",
        headers={
            "Content-Disposition": f'inline; filename="{asset.asset_code}_qr.png"',
            "Cache-Control": "no-store",
        },
    )


@router.patch("/{asset_id}", response_model=AssetRead)
def update_asset(
    asset_id: int,
    payload: AssetUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.MANAGER)),
):
    asset = _get_asset_or_404(db, asset_id)
    updates = payload.model_dump(exclude_unset=True)

    if "asset_code" in updates:
        duplicate = db.execute(
            select(Asset).where(
                func.lower(Asset.asset_code) == updates["asset_code"].lower(),
                Asset.id != asset_id,
            )
        ).scalar_one_or_none()
        if duplicate:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Asset ID '{updates['asset_code']}' already exists.",
            )

    new_purchase_date = updates.get("purchase_date", asset.purchase_date)
    new_warranty_date = updates.get("warranty_expiry_date", asset.warranty_expiry_date)
    if new_warranty_date < new_purchase_date:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Warranty expiry date cannot be earlier than the purchase date.",
        )

    if "asset_status" in updates:
        target_status = updates["asset_status"]
        if target_status == AssetStatus.ASSIGNED and asset.assigned_employee_id is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot set status to 'Assigned' without assigning an active employee. Use the assign endpoint.",
            )
        if target_status != AssetStatus.ASSIGNED and asset.assigned_employee_id is not None:
            db.add(
                AssetAssignmentHistory(
                    asset_id=asset.id,
                    employee_id=asset.assigned_employee_id,
                    action=AssignmentAction.UNASSIGNED,
                    performed_by_user_id=current_user.id,
                    notes=f"Auto-unassigned due to status change to {target_status.value}.",
                )
            )
            asset.assigned_employee_id = None

    for key, value in updates.items():
        setattr(asset, key, value)

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Could not update asset due to a duplicate or constraint violation.",
        )

    return _get_asset_or_404(db, asset_id)


@router.post("/{asset_id}/assign", response_model=AssetRead)
def assign_asset(
    asset_id: int,
    payload: AssetAssignRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.MANAGER)),
):
    asset = _get_asset_or_404(db, asset_id)

    if asset.asset_status == AssetStatus.ASSIGNED or asset.assigned_employee_id is not None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Asset is already assigned to an employee. Unassign it first.",
        )
    if asset.asset_status in (AssetStatus.UNDER_MAINTENANCE, AssetStatus.RETIRED):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Assets with status '{asset.asset_status.value}' cannot be assigned.",
        )

    employee = db.get(Employee, payload.employee_id)
    if not employee:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Employee with id {payload.employee_id} not found.",
        )
    if employee.employment_status != EmploymentStatus.ACTIVE:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only active employees can receive new IT asset assignments.",
        )

    asset.assigned_employee_id = employee.id
    asset.asset_status = AssetStatus.ASSIGNED
    db.add(
        AssetAssignmentHistory(
            asset_id=asset.id,
            employee_id=employee.id,
            action=AssignmentAction.ASSIGNED,
            performed_by_user_id=current_user.id,
            notes=f"Assigned to {employee.employee_name}.",
        )
    )
    db.commit()
    return _get_asset_or_404(db, asset_id)


@router.post("/{asset_id}/unassign", response_model=AssetRead)
def unassign_asset(
    asset_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.MANAGER)),
):
    asset = _get_asset_or_404(db, asset_id)

    if asset.assigned_employee_id is None and asset.asset_status != AssetStatus.ASSIGNED:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Asset is not currently assigned to any employee.",
        )

    prev_emp_id = asset.assigned_employee_id
    asset.assigned_employee_id = None
    asset.asset_status = AssetStatus.AVAILABLE
    db.add(
        AssetAssignmentHistory(
            asset_id=asset.id,
            employee_id=prev_emp_id,
            action=AssignmentAction.UNASSIGNED,
            performed_by_user_id=current_user.id,
            notes="Returned to inventory (Available).",
        )
    )
    db.commit()
    return _get_asset_or_404(db, asset_id)
