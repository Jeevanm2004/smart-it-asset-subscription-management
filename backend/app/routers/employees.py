from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.database import get_db
from app.models import Employee, EmploymentStatus, User, UserRole
from app.schemas import (
    AssignedAssetBrief,
    EmployeeCreate,
    EmployeeDetailRead,
    EmployeeRead,
    EmployeeUpdate,
)
from app.security import get_current_user, require_roles

router = APIRouter(prefix="/employees", tags=["Employees"])


def _to_employee_read(emp: Employee) -> EmployeeRead:
    return EmployeeRead(
        id=emp.id,
        employee_id=emp.employee_id,
        employee_name=emp.employee_name,
        email=emp.email,
        department=emp.department,
        employment_status=emp.employment_status,
        created_at=emp.created_at,
        updated_at=emp.updated_at,
        assigned_asset_count=len(emp.assets),
    )


@router.post("", response_model=EmployeeRead, status_code=status.HTTP_201_CREATED)
def create_employee(
    payload: EmployeeCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN)),
):
    existing = db.execute(
        select(Employee).where(
            or_(
                func.lower(Employee.employee_id) == payload.employee_id.lower(),
                func.lower(Employee.email) == str(payload.email).lower(),
            )
        )
    ).scalar_one_or_none()

    if existing:
        if existing.employee_id.lower() == payload.employee_id.lower():
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Employee ID '{payload.employee_id}' already exists.",
            )
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Email '{payload.email}' is already registered.",
        )

    employee = Employee(
        employee_id=payload.employee_id,
        employee_name=payload.employee_name,
        email=str(payload.email),
        department=payload.department,
        employment_status=payload.employment_status,
    )
    db.add(employee)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Employee ID or email already exists.",
        )
    db.refresh(employee)
    return _to_employee_read(employee)


@router.get("", response_model=list[EmployeeRead])
def list_employees(
    department: str | None = Query(default=None),
    employment_status: EmploymentStatus | None = Query(default=None, alias="status"),
    search: str | None = Query(default=None),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    stmt = select(Employee).options(selectinload(Employee.assets))

    if department:
        stmt = stmt.where(func.lower(Employee.department) == department.strip().lower())
    if employment_status:
        stmt = stmt.where(Employee.employment_status == employment_status)
    if search:
        term = f"%{search.strip().lower()}%"
        stmt = stmt.where(
            or_(
                func.lower(Employee.employee_name).like(term),
                func.lower(Employee.employee_id).like(term),
                func.lower(Employee.email).like(term),
                func.lower(Employee.department).like(term),
            )
        )

    stmt = stmt.order_by(Employee.employee_name.asc())
    employees = db.execute(stmt).scalars().unique().all()
    return [_to_employee_read(emp) for emp in employees]


@router.get("/{employee_pk}", response_model=EmployeeDetailRead)
def get_employee(
    employee_pk: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    employee = db.execute(
        select(Employee)
        .options(selectinload(Employee.assets))
        .where(Employee.id == employee_pk)
    ).scalar_one_or_none()

    if not employee:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Employee with id {employee_pk} not found.",
        )

    return EmployeeDetailRead(
        id=employee.id,
        employee_id=employee.employee_id,
        employee_name=employee.employee_name,
        email=employee.email,
        department=employee.department,
        employment_status=employee.employment_status,
        created_at=employee.created_at,
        updated_at=employee.updated_at,
        assigned_asset_count=len(employee.assets),
        assigned_assets=[AssignedAssetBrief.model_validate(a) for a in employee.assets],
    )


@router.patch("/{employee_pk}", response_model=EmployeeRead)
def update_employee(
    employee_pk: int,
    payload: EmployeeUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN)),
):
    employee = db.execute(
        select(Employee)
        .options(selectinload(Employee.assets))
        .where(Employee.id == employee_pk)
    ).scalar_one_or_none()

    if not employee:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Employee with id {employee_pk} not found.",
        )

    updates = payload.model_dump(exclude_unset=True)

    if "employee_id" in updates:
        duplicate = db.execute(
            select(Employee).where(
                func.lower(Employee.employee_id) == updates["employee_id"].lower(),
                Employee.id != employee_pk,
            )
        ).scalar_one_or_none()
        if duplicate:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Employee ID '{updates['employee_id']}' already exists.",
            )

    if "email" in updates:
        updates["email"] = str(updates["email"])
        duplicate = db.execute(
            select(Employee).where(
                func.lower(Employee.email) == updates["email"].lower(),
                Employee.id != employee_pk,
            )
        ).scalar_one_or_none()
        if duplicate:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Email '{updates['email']}' is already registered.",
            )

    for key, value in updates.items():
        setattr(employee, key, value)

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Employee ID or email already exists.",
        )

    db.refresh(employee)
    return _to_employee_read(employee)
