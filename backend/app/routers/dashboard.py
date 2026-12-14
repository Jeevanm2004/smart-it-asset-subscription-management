from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import User
from app.schemas import (
    BudgetVsExpenseResponse,
    DashboardExpensesResponse,
    DashboardSummary,
    RecommendationsResponse,
    UpcomingRenewalsResponse,
)
from app.security import get_current_user
from app.services.dashboard import (
    get_budget_vs_expense,
    get_dashboard_expenses,
    get_dashboard_summary,
    get_optimization_recommendations,
    get_upcoming_renewals,
)

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("/summary", response_model=DashboardSummary)
def dashboard_summary(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    return get_dashboard_summary(db)


@router.get("/expenses", response_model=DashboardExpensesResponse)
def dashboard_expenses(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    return get_dashboard_expenses(db)


@router.get("/upcoming-renewals", response_model=UpcomingRenewalsResponse)
def dashboard_upcoming_renewals(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    return get_upcoming_renewals(db)


@router.get("/budget-vs-expense", response_model=BudgetVsExpenseResponse)
def dashboard_budget_vs_expense(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    return get_budget_vs_expense(db)


@router.get("/recommendations", response_model=RecommendationsResponse)
def dashboard_recommendations(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    return get_optimization_recommendations(db)
