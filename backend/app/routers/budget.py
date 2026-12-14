from decimal import Decimal

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models import BudgetSettings, User, UserRole
from app.schemas import BudgetRead, BudgetUpdate
from app.security import get_current_user, require_roles

router = APIRouter(prefix="/budget", tags=["Budget Settings"])


@router.get("", response_model=BudgetRead)
def get_budget(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    row = (
        db.execute(
            select(BudgetSettings)
            .options(joinedload(BudgetSettings.updated_by))
            .order_by(BudgetSettings.id.asc())
        )
        .scalars()
        .first()
    )
    if not row:
        return BudgetRead(
            id=None,
            monthly_budget_inr=Decimal("50000.00"),
            notes="Default monthly technology budget (not yet customized).",
            updated_by_name=None,
            updated_at=None,
        )
    return BudgetRead(
        id=row.id,
        monthly_budget_inr=row.monthly_budget_inr,
        notes=row.notes,
        updated_by_name=row.updated_by.full_name if row.updated_by else None,
        updated_at=row.updated_at,
    )


@router.patch("", response_model=BudgetRead)
def update_budget(
    payload: BudgetUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.ADMIN)),
):
    row = db.execute(select(BudgetSettings).order_by(BudgetSettings.id.asc())).scalars().first()
    if not row:
        row = BudgetSettings(
            monthly_budget_inr=payload.monthly_budget_inr,
            notes=payload.notes,
            updated_by_user_id=current_user.id,
        )
        db.add(row)
    else:
        row.monthly_budget_inr = payload.monthly_budget_inr
        if payload.notes is not None:
            row.notes = payload.notes
        row.updated_by_user_id = current_user.id

    db.commit()
    db.refresh(row)
    return BudgetRead(
        id=row.id,
        monthly_budget_inr=row.monthly_budget_inr,
        notes=row.notes,
        updated_by_name=current_user.full_name,
        updated_at=row.updated_at,
    )
