"""Financial, license utilization, and IST calendar calculation utilities."""

from datetime import date, datetime
from decimal import Decimal, ROUND_HALF_UP
from zoneinfo import ZoneInfo

from dateutil.relativedelta import relativedelta

from app.config import settings
from app.models import BillingCycle, Subscription


TWO_DP = Decimal("0.01")


def round_money(value: Decimal) -> Decimal:
    return value.quantize(TWO_DP, rounding=ROUND_HALF_UP)


def today_ist() -> date:
    """Return the current calendar date in Indian Standard Time (IST)."""
    return datetime.now(ZoneInfo(settings.app_timezone)).date()


def calculate_monthly_equivalent(cost: Decimal, billing_cycle: BillingCycle) -> Decimal:
    cost = Decimal(cost)
    divisors = {
        BillingCycle.MONTHLY: Decimal("1"),
        BillingCycle.QUARTERLY: Decimal("3"),
        BillingCycle.HALF_YEARLY: Decimal("6"),
        BillingCycle.YEARLY: Decimal("12"),
    }
    return round_money(cost / divisors[billing_cycle])


def calculate_annual_equivalent(cost: Decimal, billing_cycle: BillingCycle) -> Decimal:
    cost = Decimal(cost)
    multipliers = {
        BillingCycle.MONTHLY: Decimal("12"),
        BillingCycle.QUARTERLY: Decimal("4"),
        BillingCycle.HALF_YEARLY: Decimal("2"),
        BillingCycle.YEARLY: Decimal("1"),
    }
    return round_money(cost * multipliers[billing_cycle])


def calculate_next_renewal_date(current_date: date, billing_cycle: BillingCycle) -> date:
    """Advance renewal date using calendar-based arithmetic (not fixed day counts)."""
    deltas = {
        BillingCycle.MONTHLY: relativedelta(months=1),
        BillingCycle.QUARTERLY: relativedelta(months=3),
        BillingCycle.HALF_YEARLY: relativedelta(months=6),
        BillingCycle.YEARLY: relativedelta(years=1),
    }
    return current_date + deltas[billing_cycle]


def calculate_license_metrics(
    monthly_equivalent: Decimal,
    total_licenses: int,
    used_licenses: int,
) -> tuple[int, Decimal, bool, Decimal]:
    """Return (unused_licenses, utilization_percent, is_underutilized, estimated_monthly_unused_cost)."""
    unused = max(total_licenses - used_licenses, 0)
    if total_licenses <= 0:
        return 0, Decimal("0.00"), False, Decimal("0.00")

    utilization_pct = round_money((Decimal(used_licenses) * Decimal("100")) / Decimal(total_licenses))
    is_underutilized = utilization_pct < Decimal("50")
    unused_cost = round_money(
        (monthly_equivalent * Decimal(unused)) / Decimal(total_licenses)
    )
    return unused, utilization_pct, is_underutilized, unused_cost


def serialize_subscription(sub: Subscription) -> dict:
    monthly_eq = calculate_monthly_equivalent(sub.subscription_cost, sub.billing_cycle)
    annual_eq = calculate_annual_equivalent(sub.subscription_cost, sub.billing_cycle)
    unused, utilization_pct, is_underutilized, unused_cost = calculate_license_metrics(
        monthly_eq, sub.total_licenses, sub.used_licenses
    )
    return {
        "id": sub.id,
        "subscription_name": sub.subscription_name,
        "service_provider": sub.service_provider,
        "subscription_category": sub.subscription_category,
        "subscription_cost": round_money(Decimal(sub.subscription_cost)),
        "billing_cycle": sub.billing_cycle,
        "subscription_start_date": sub.subscription_start_date,
        "next_renewal_date": sub.next_renewal_date,
        "total_licenses": sub.total_licenses,
        "used_licenses": sub.used_licenses,
        "unused_licenses": unused,
        "license_utilization_percent": utilization_pct,
        "is_underutilized": is_underutilized,
        "monthly_equivalent_cost": monthly_eq,
        "annual_equivalent_cost": annual_eq,
        "estimated_monthly_unused_cost": unused_cost,
        "subscription_status": sub.subscription_status,
        "auto_renewal": sub.auto_renewal,
        "notes": sub.notes,
        "created_at": sub.created_at,
        "updated_at": sub.updated_at,
    }
