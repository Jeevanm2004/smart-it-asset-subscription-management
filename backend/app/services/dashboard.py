from collections import defaultdict
from datetime import timedelta
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.models import Asset, AssetStatus, BudgetSettings, Subscription, SubscriptionStatus
from app.schemas import (
    BudgetVsExpenseResponse,
    CategoryExpenseItem,
    DashboardExpensesResponse,
    DashboardSummary,
    DistributionItem,
    ExpiringWarrantyItem,
    LicenseUtilizationItem,
    OptimizationRecommendation,
    ProviderExpenseItem,
    RecommendationsResponse,
    UpcomingRenewalItem,
    UpcomingRenewalsResponse,
)
from app.services.calculations import (
    calculate_annual_equivalent,
    calculate_license_metrics,
    calculate_monthly_equivalent,
    round_money,
    today_ist,
)


def get_dashboard_summary(db: Session) -> DashboardSummary:
    as_of = today_ist()
    window_end = as_of + timedelta(days=30)

    assets = db.execute(select(Asset)).scalars().all()
    subscriptions = db.execute(select(Subscription)).scalars().all()

    total_assets = len(assets)
    assigned_assets = sum(1 for a in assets if a.asset_status == AssetStatus.ASSIGNED)
    available_assets = sum(1 for a in assets if a.asset_status == AssetStatus.AVAILABLE)
    maintenance_assets = sum(1 for a in assets if a.asset_status == AssetStatus.UNDER_MAINTENANCE)
    retired_assets = sum(1 for a in assets if a.asset_status == AssetStatus.RETIRED)
    total_asset_value = round_money(
        sum((Decimal(a.purchase_price) for a in assets), Decimal("0.00"))
    )

    expiring_warranties_count = sum(
        1
        for a in assets
        if a.asset_status != AssetStatus.RETIRED
        and as_of <= a.warranty_expiry_date <= window_end
    )

    active_subs = [s for s in subscriptions if s.subscription_status == SubscriptionStatus.ACTIVE]
    total_monthly = Decimal("0.00")
    total_annual = Decimal("0.00")
    total_unused_licenses = 0
    total_unused_cost = Decimal("0.00")
    renewing_soon_count = 0

    for sub in active_subs:
        monthly_eq = calculate_monthly_equivalent(sub.subscription_cost, sub.billing_cycle)
        annual_eq = calculate_annual_equivalent(sub.subscription_cost, sub.billing_cycle)
        unused, _, _, unused_cost = calculate_license_metrics(
            monthly_eq, sub.total_licenses, sub.used_licenses
        )
        total_monthly += monthly_eq
        total_annual += annual_eq
        total_unused_licenses += unused
        total_unused_cost += unused_cost
        if as_of <= sub.next_renewal_date <= window_end:
            renewing_soon_count += 1

    return DashboardSummary(
        as_of_date_ist=as_of,
        total_it_assets=total_assets,
        assigned_assets=assigned_assets,
        available_assets=available_assets,
        assets_under_maintenance=maintenance_assets,
        retired_assets=retired_assets,
        total_it_asset_purchase_value=total_asset_value,
        active_software_subscriptions=len(active_subs),
        estimated_monthly_subscription_expenses=round_money(total_monthly),
        estimated_annual_subscription_expenses=round_money(total_annual),
        subscriptions_renewing_within_30_days=renewing_soon_count,
        assets_with_warranty_expiring_within_30_days=expiring_warranties_count,
        total_unused_software_licenses=total_unused_licenses,
        estimated_monthly_unused_license_cost=round_money(total_unused_cost),
    )


def get_dashboard_expenses(db: Session) -> DashboardExpensesResponse:
    assets = db.execute(select(Asset)).scalars().all()
    active_subs = (
        db.execute(
            select(Subscription).where(Subscription.subscription_status == SubscriptionStatus.ACTIVE)
        )
        .scalars()
        .all()
    )

    by_category: dict[str, dict] = defaultdict(
        lambda: {"monthly": Decimal("0.00"), "annual": Decimal("0.00"), "count": 0}
    )
    by_provider: dict[str, dict] = defaultdict(
        lambda: {"monthly": Decimal("0.00"), "annual": Decimal("0.00"), "count": 0}
    )
    utilization_items: list[LicenseUtilizationItem] = []

    for sub in active_subs:
        monthly_eq = calculate_monthly_equivalent(sub.subscription_cost, sub.billing_cycle)
        annual_eq = calculate_annual_equivalent(sub.subscription_cost, sub.billing_cycle)
        unused, util_pct, is_underutilized, unused_cost = calculate_license_metrics(
            monthly_eq, sub.total_licenses, sub.used_licenses
        )

        cat = sub.subscription_category.value
        by_category[cat]["monthly"] += monthly_eq
        by_category[cat]["annual"] += annual_eq
        by_category[cat]["count"] += 1

        prov = sub.service_provider
        by_provider[prov]["monthly"] += monthly_eq
        by_provider[prov]["annual"] += annual_eq
        by_provider[prov]["count"] += 1

        utilization_items.append(
            LicenseUtilizationItem(
                id=sub.id,
                subscription_name=sub.subscription_name,
                service_provider=sub.service_provider,
                total_licenses=sub.total_licenses,
                used_licenses=sub.used_licenses,
                unused_licenses=unused,
                utilization_percent=util_pct,
                is_underutilized=is_underutilized,
                estimated_monthly_unused_cost=unused_cost,
            )
        )

    asset_cat_counts: dict[str, int] = defaultdict(int)
    asset_status_counts: dict[str, int] = defaultdict(int)
    for asset in assets:
        asset_cat_counts[asset.asset_category.value] += 1
        asset_status_counts[asset.asset_status.value] += 1

    return DashboardExpensesResponse(
        expenses_by_category=sorted(
            [
                CategoryExpenseItem(
                    category=cat,
                    monthly_cost=round_money(data["monthly"]),
                    annual_cost=round_money(data["annual"]),
                    subscription_count=data["count"],
                )
                for cat, data in by_category.items()
            ],
            key=lambda item: item.monthly_cost,
            reverse=True,
        ),
        expenses_by_provider=sorted(
            [
                ProviderExpenseItem(
                    provider=prov,
                    monthly_cost=round_money(data["monthly"]),
                    annual_cost=round_money(data["annual"]),
                    subscription_count=data["count"],
                )
                for prov, data in by_provider.items()
            ],
            key=lambda item: item.monthly_cost,
            reverse=True,
        ),
        assets_by_category=sorted(
            [DistributionItem(label=k, count=v) for k, v in asset_cat_counts.items()],
            key=lambda item: item.count,
            reverse=True,
        ),
        assets_by_status=sorted(
            [DistributionItem(label=k, count=v) for k, v in asset_status_counts.items()],
            key=lambda item: item.count,
            reverse=True,
        ),
        license_utilization=sorted(
            utilization_items, key=lambda item: item.utilization_percent
        ),
    )


def get_upcoming_renewals(db: Session) -> UpcomingRenewalsResponse:
    as_of = today_ist()
    window_end = as_of + timedelta(days=30)

    subs = (
        db.execute(
            select(Subscription)
            .where(
                Subscription.subscription_status == SubscriptionStatus.ACTIVE,
                Subscription.next_renewal_date >= as_of,
                Subscription.next_renewal_date <= window_end,
            )
            .order_by(Subscription.next_renewal_date.asc())
        )
        .scalars()
        .all()
    )

    assets = (
        db.execute(
            select(Asset)
            .options(joinedload(Asset.assigned_employee))
            .where(
                Asset.asset_status != AssetStatus.RETIRED,
                Asset.warranty_expiry_date >= as_of,
                Asset.warranty_expiry_date <= window_end,
            )
            .order_by(Asset.warranty_expiry_date.asc())
        )
        .scalars()
        .all()
    )

    return UpcomingRenewalsResponse(
        as_of_date_ist=as_of,
        window_end_date_ist=window_end,
        upcoming_renewals=[
            UpcomingRenewalItem(
                id=s.id,
                subscription_name=s.subscription_name,
                service_provider=s.service_provider,
                subscription_category=s.subscription_category,
                billing_cycle=s.billing_cycle,
                subscription_cost=round_money(Decimal(s.subscription_cost)),
                next_renewal_date=s.next_renewal_date,
                days_until_renewal=(s.next_renewal_date - as_of).days,
                auto_renewal=s.auto_renewal,
            )
            for s in subs
        ],
        expiring_warranties=[
            ExpiringWarrantyItem(
                id=a.id,
                asset_code=a.asset_code,
                asset_name=a.asset_name,
                asset_category=a.asset_category,
                brand=a.brand,
                asset_status=a.asset_status,
                assigned_employee_name=(
                    a.assigned_employee.employee_name if a.assigned_employee else None
                ),
                warranty_expiry_date=a.warranty_expiry_date,
                days_until_expiry=(a.warranty_expiry_date - as_of).days,
            )
            for a in assets
        ],
    )


def get_budget_vs_expense(db: Session) -> BudgetVsExpenseResponse:
    as_of = today_ist()
    budget_row = (
        db.execute(select(BudgetSettings).order_by(BudgetSettings.id.asc())).scalars().first()
    )
    monthly_budget = (
        round_money(Decimal(budget_row.monthly_budget_inr))
        if budget_row
        else Decimal("50000.00")
    )

    active_subs = (
        db.execute(
            select(Subscription).where(Subscription.subscription_status == SubscriptionStatus.ACTIVE)
        )
        .scalars()
        .all()
    )
    actual_monthly = round_money(
        sum(
            (calculate_monthly_equivalent(s.subscription_cost, s.billing_cycle) for s in active_subs),
            Decimal("0.00"),
        )
    )
    remaining = round_money(monthly_budget - actual_monthly)
    util_pct = (
        round_money((actual_monthly / monthly_budget) * Decimal("100"))
        if monthly_budget > 0
        else Decimal("0.00")
    )
    return BudgetVsExpenseResponse(
        as_of_date_ist=as_of,
        monthly_budget_inr=monthly_budget,
        actual_monthly_expense_inr=actual_monthly,
        remaining_budget_inr=remaining,
        budget_utilization_percent=util_pct,
        is_over_budget=actual_monthly > monthly_budget,
        annual_budget_inr=round_money(monthly_budget * Decimal("12")),
        annual_projected_expense_inr=round_money(actual_monthly * Decimal("12")),
    )


def get_optimization_recommendations(db: Session) -> RecommendationsResponse:
    from app.models import BillingCycle

    active_subs = (
        db.execute(
            select(Subscription).where(Subscription.subscription_status == SubscriptionStatus.ACTIVE)
        )
        .scalars()
        .all()
    )

    recommendations: list[OptimizationRecommendation] = []
    for sub in active_subs:
        monthly_eq = calculate_monthly_equivalent(sub.subscription_cost, sub.billing_cycle)
        unused, util_pct, is_underutilized, unused_cost = calculate_license_metrics(
            monthly_eq, sub.total_licenses, sub.used_licenses
        )

        if is_underutilized and unused > 0:
            recommendations.append(
                OptimizationRecommendation(
                    subscription_id=sub.id,
                    subscription_name=sub.subscription_name,
                    service_provider=sub.service_provider,
                    recommendation_type="underutilized_seats",
                    severity="high",
                    title=f"Right-size {sub.subscription_name} ({util_pct:.0f}% used)",
                    description=(
                        f"{unused} of {sub.total_licenses} licenses are unused. "
                        f"Reducing unused seats could free up roughly ₹{unused_cost}/month."
                    ),
                    estimated_monthly_savings_inr=unused_cost,
                )
            )
        elif util_pct < Decimal("75") and unused > 0:
            recommendations.append(
                OptimizationRecommendation(
                    subscription_id=sub.id,
                    subscription_name=sub.subscription_name,
                    service_provider=sub.service_provider,
                    recommendation_type="seat_review",
                    severity="medium",
                    title=f"Review unused seats on {sub.subscription_name}",
                    description=(
                        f"{unused} seat(s) are currently unassigned ({util_pct:.0f}% utilized). "
                        f"Consider reclaiming them before the next renewal."
                    ),
                    estimated_monthly_savings_inr=unused_cost,
                )
            )

        if sub.billing_cycle == BillingCycle.MONTHLY and monthly_eq >= Decimal("10000.00"):
            retained_monthly = (
                monthly_eq - unused_cost if is_underutilized and unused > 0 else monthly_eq
            )
            annual_switch_est = round_money(retained_monthly * Decimal("0.10"))
            if annual_switch_est > Decimal("0.00"):
                recommendations.append(
                    OptimizationRecommendation(
                        subscription_id=sub.id,
                        subscription_name=sub.subscription_name,
                        service_provider=sub.service_provider,
                        recommendation_type="annual_billing_review",
                        severity="low",
                        title=f"Evaluate annual billing for {sub.subscription_name}",
                        description=(
                            f"Currently billed monthly (₹{monthly_eq}/mo). "
                            f"Vendors commonly offer ~10% annual commitment discounts on retained spend."
                        ),
                        estimated_monthly_savings_inr=annual_switch_est,
                    )
                )

    recommendations.sort(key=lambda r: r.estimated_monthly_savings_inr, reverse=True)
    total_savings = round_money(
        sum((r.estimated_monthly_savings_inr for r in recommendations), Decimal("0.00"))
    )
    return RecommendationsResponse(
        total_estimated_monthly_savings_inr=total_savings,
        recommendations=recommendations,
    )
