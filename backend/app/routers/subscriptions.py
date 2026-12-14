from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models import (
    BillingCycle,
    Subscription,
    SubscriptionCategory,
    SubscriptionRenewalHistory,
    SubscriptionStatus,
    User,
    UserRole,
)
from app.schemas import (
    SubscriptionCreate,
    SubscriptionRead,
    SubscriptionRenewalHistoryRead,
    SubscriptionUpdate,
)
from app.security import get_current_user, require_roles
from app.services.calculations import calculate_next_renewal_date, serialize_subscription

router = APIRouter(prefix="/subscriptions", tags=["Subscriptions"])


def _get_subscription_or_404(db: Session, subscription_id: int) -> Subscription:
    sub = db.get(Subscription, subscription_id)
    if not sub:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Subscription with id {subscription_id} not found.",
        )
    return sub


@router.post("", response_model=SubscriptionRead, status_code=status.HTTP_201_CREATED)
def create_subscription(
    payload: SubscriptionCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN, UserRole.MANAGER)),
):
    subscription = Subscription(
        subscription_name=payload.subscription_name,
        service_provider=payload.service_provider,
        subscription_category=payload.subscription_category,
        subscription_cost=payload.subscription_cost,
        billing_cycle=payload.billing_cycle,
        subscription_start_date=payload.subscription_start_date,
        next_renewal_date=payload.next_renewal_date,
        total_licenses=payload.total_licenses,
        used_licenses=payload.used_licenses,
        subscription_status=payload.subscription_status,
        auto_renewal=payload.auto_renewal,
        notes=payload.notes,
    )
    db.add(subscription)
    db.commit()
    db.refresh(subscription)
    return serialize_subscription(subscription)


@router.get("", response_model=list[SubscriptionRead])
def list_subscriptions(
    subscription_status: SubscriptionStatus | None = Query(default=None, alias="status"),
    category: SubscriptionCategory | None = Query(default=None),
    billing_cycle: BillingCycle | None = Query(default=None),
    search: str | None = Query(default=None),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    stmt = select(Subscription)

    if subscription_status:
        stmt = stmt.where(Subscription.subscription_status == subscription_status)
    if category:
        stmt = stmt.where(Subscription.subscription_category == category)
    if billing_cycle:
        stmt = stmt.where(Subscription.billing_cycle == billing_cycle)
    if search:
        term = f"%{search.strip().lower()}%"
        stmt = stmt.where(
            or_(
                func.lower(Subscription.subscription_name).like(term),
                func.lower(Subscription.service_provider).like(term),
            )
        )

    stmt = stmt.order_by(Subscription.next_renewal_date.asc())
    subscriptions = db.execute(stmt).scalars().all()
    return [serialize_subscription(sub) for sub in subscriptions]


@router.get("/{subscription_id}", response_model=SubscriptionRead)
def get_subscription(
    subscription_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    return serialize_subscription(_get_subscription_or_404(db, subscription_id))


@router.get("/{subscription_id}/history", response_model=list[SubscriptionRenewalHistoryRead])
def get_subscription_history(
    subscription_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    _get_subscription_or_404(db, subscription_id)
    rows = (
        db.execute(
            select(SubscriptionRenewalHistory)
            .options(joinedload(SubscriptionRenewalHistory.renewed_by))
            .where(SubscriptionRenewalHistory.subscription_id == subscription_id)
            .order_by(
                SubscriptionRenewalHistory.created_at.desc(),
                SubscriptionRenewalHistory.id.desc(),
            )
        )
        .scalars()
        .all()
    )
    return [
        SubscriptionRenewalHistoryRead(
            id=row.id,
            subscription_id=row.subscription_id,
            previous_renewal_date=row.previous_renewal_date,
            new_renewal_date=row.new_renewal_date,
            cost_at_renewal=row.cost_at_renewal,
            billing_cycle=row.billing_cycle,
            renewed_by_name=row.renewed_by.full_name if row.renewed_by else None,
            created_at=row.created_at,
        )
        for row in rows
    ]


@router.patch("/{subscription_id}", response_model=SubscriptionRead)
def update_subscription(
    subscription_id: int,
    payload: SubscriptionUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN, UserRole.MANAGER)),
):
    sub = _get_subscription_or_404(db, subscription_id)
    updates = payload.model_dump(exclude_unset=True)

    new_total = updates.get("total_licenses", sub.total_licenses)
    new_used = updates.get("used_licenses", sub.used_licenses)
    if new_used > new_total:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Used licenses cannot exceed purchased licenses.",
        )

    new_start = updates.get("subscription_start_date", sub.subscription_start_date)
    new_renewal = updates.get("next_renewal_date", sub.next_renewal_date)
    if new_renewal < new_start:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Next renewal date cannot be earlier than the subscription start date.",
        )

    for key, value in updates.items():
        setattr(sub, key, value)

    db.commit()
    db.refresh(sub)
    return serialize_subscription(sub)


@router.post("/{subscription_id}/renew", response_model=SubscriptionRead)
def renew_subscription(
    subscription_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.MANAGER)),
):
    sub = _get_subscription_or_404(db, subscription_id)

    if sub.subscription_status != SubscriptionStatus.ACTIVE:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Only active subscriptions can be renewed. Current status is '{sub.subscription_status.value}'.",
        )

    previous_date = sub.next_renewal_date
    new_date = calculate_next_renewal_date(previous_date, sub.billing_cycle)
    sub.next_renewal_date = new_date
    db.add(
        SubscriptionRenewalHistory(
            subscription_id=sub.id,
            previous_renewal_date=previous_date,
            new_renewal_date=new_date,
            cost_at_renewal=sub.subscription_cost,
            billing_cycle=sub.billing_cycle,
            renewed_by_user_id=current_user.id,
        )
    )
    db.commit()
    db.refresh(sub)
    return serialize_subscription(sub)
