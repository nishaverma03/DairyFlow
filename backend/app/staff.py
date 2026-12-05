"""Authenticated staff ledger. Payments and their report expense commit together."""
from datetime import date
from decimal import Decimal
from typing import Annotated, Literal
from uuid import uuid4
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select, update, func
from sqlalchemy.exc import IntegrityError
from app.api.management import DB, require_manager, insert_for
from app.models import Expense
from app.staff_models import Staff, StaffSalary, StaffPayment

router = APIRouter(prefix="/api/staff", tags=["Staff"], dependencies=[Depends(require_manager)])
Identifier = Annotated[str, Field(pattern=r"^[A-Za-z0-9_-]{1,80}$")]
Month = Annotated[str, Field(pattern=r"^[1-9][0-9]{3}-(0[1-9]|1[0-2])$")]
Money = Annotated[Decimal, Field(gt=0, max_digits=12, decimal_places=2)]


class StaffInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    id: Identifier | None = None
    name: str = Field(min_length=1, max_length=120)
    phone: str = Field(default="", pattern=r"^(?:[0-9]{10})?$")
    duty: str = Field(default="", max_length=160)
    notes: str = Field(default="", max_length=1000)
    salary: Money
    active: bool = True


class SalaryInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    salary: Money


class PaymentInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    id: Identifier
    month: Month
    amount: Money
    paid_date: date
    mode: Literal["Cash", "Bank Transfer", "UPI", "Other"] = "Cash"
    notes: str = Field(default="", max_length=1000)


class ImportPayment(PaymentInput):
    staff_id: Identifier
    salary: Money
    staff_name: str | None = Field(default=None, min_length=1, max_length=120)


class ImportSalary(SalaryInput):
    staff_id: Identifier
    month: Month


class StaffImport(BaseModel):
    model_config = ConfigDict(extra="forbid")
    staff: list[StaffInput] = Field(max_length=500)
    payments: list[ImportPayment] = Field(default_factory=list, max_length=5000)
    salaries: list[ImportSalary] = Field(default_factory=list, max_length=6000)


def staff_dict(row):
    return {"id": row.id, "name": row.name, "phone": row.phone, "duty": row.duty,
            "notes": row.notes, "salary": row.salary, "active": row.active}


def payment_dict(row):
    return {"id": row.id, "staff_id": row.staff_id, "staff_name": row.staff_name,
            "month": row.month, "amount": row.amount, "paid_date": row.paid_date,
            "mode": row.mode, "notes": row.notes, "expense_id": row.expense_id}


def lock_staff(db, staff_id, active=False):
    # Real row write lock works on PostgreSQL and SQLite. Serializes overpayment checks.
    result = db.execute(update(Staff).where(Staff.id == staff_id).values(id=Staff.id))
    if result.rowcount != 1:
        raise HTTPException(404, "Staff member not found")
    row = db.get(Staff, staff_id)
    if active and not row.active:
        raise HTTPException(409, "Restore this staff member before adding payments.")
    return row


def paid_total(db, staff_id, month, exclude=None):
    statement = select(func.coalesce(func.sum(StaffPayment.amount), 0)).where(StaffPayment.staff_id == staff_id, StaffPayment.month == month)
    if exclude:
        statement = statement.where(StaffPayment.id != exclude)
    return db.scalar(statement)


def salary_for(db, staff, month):
    saved = db.get(StaffSalary, (staff.id, month))
    if saved is None:
        saved = StaffSalary(staff_id=staff.id, month=month, salary=staff.salary)
        db.add(saved)
        db.flush()
    return saved


def save_payment(db, staff, body, existing=None):
    salary = salary_for(db, staff, body.month)
    total = paid_total(db, staff.id, body.month, existing.id if existing else None)
    if total + body.amount > salary.salary:
        raise HTTPException(409, "This payment exceeds the remaining salary for the selected month.")
    expense = db.get(Expense, existing.expense_id) if existing else Expense()
    expense.category = "Staff Management"
    recorded_name = existing.staff_name if existing else getattr(body, "staff_name", None) or staff.name
    expense.description = f"Salary payment: {recorded_name} ({body.month})"
    expense.amount = body.amount
    # Report cash salary payments in the month actually paid, including arrears.
    expense.expense_date = body.paid_date
    expense.payment_status = "Paid"
    expense.paid_date = body.paid_date
    db.add(expense)
    db.flush()
    payment = existing or StaffPayment(id=body.id, staff_id=staff.id, expense_id=expense.id)
    payment.staff_name = recorded_name
    payment.month, payment.amount = body.month, body.amount
    payment.paid_date, payment.mode, payment.notes = body.paid_date, body.mode, body.notes
    db.add(payment)
    try:
        db.flush()
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(409, "Payment ID already exists. Reload history before retrying.") from error
    return payment


@router.get("")
def read_ledger(db: DB):
    return {
        "staff": [staff_dict(row) for row in db.scalars(select(Staff).order_by(Staff.name))],
        "payments": [payment_dict(row) for row in db.scalars(select(StaffPayment).order_by(StaffPayment.paid_date.desc(), StaffPayment.id))],
        "salaries": [{"staff_id": row.staff_id, "month": row.month, "salary": row.salary} for row in db.scalars(select(StaffSalary))],
    }


@router.post("", status_code=201)
def create_staff(body: StaffInput, db: DB):
    identifier = body.id or str(uuid4())
    # The client retains its identifier for safe retry after a lost response.
    values = body.model_dump(exclude={"id"})
    created = db.execute(insert_for(db, Staff).values(id=identifier, **values).on_conflict_do_nothing(index_elements=["id"]))
    saved = db.get(Staff, identifier)
    if created.rowcount == 0 and any(getattr(saved, key) != value for key, value in values.items()):
        raise HTTPException(409, "This staff ID already exists. Reload the staff list.")
    db.commit()
    return staff_dict(saved)


@router.put("/{staff_id}")
def edit_staff(staff_id: str, body: StaffInput, db: DB):
    row = lock_staff(db, staff_id)
    if body.id is not None and body.id != staff_id:
        raise HTTPException(400, "Staff ID cannot be changed")
    for key, value in body.model_dump(exclude={"id"}).items():
        setattr(row, key, value)
    db.commit()
    return staff_dict(row)


@router.put("/{staff_id}/salary/{month}")
def set_salary(staff_id: str, month: Month, body: SalaryInput, db: DB):
    staff = lock_staff(db, staff_id)
    if body.salary < paid_total(db, staff_id, month):
        raise HTTPException(409, "Monthly salary cannot be lower than payments already recorded.")
    saved = salary_for(db, staff, month)
    saved.salary = body.salary
    db.commit()
    return {"staff_id": staff_id, "month": month, "salary": saved.salary}


@router.post("/{staff_id}/payments", status_code=201)
def add_payment(staff_id: str, body: PaymentInput, db: DB):
    staff = lock_staff(db, staff_id, active=True)
    existing = db.get(StaffPayment, body.id)
    if existing:
        if existing.staff_id != staff_id or any(getattr(existing, key) != value for key, value in body.model_dump(exclude={"id"}).items()):
            raise HTTPException(409, "Payment ID already exists with different details. Reload history.")
        return payment_dict(existing)
    payment = save_payment(db, staff, body)
    db.commit()
    return payment_dict(payment)


@router.put("/{staff_id}/payments/{payment_id}")
def edit_payment(staff_id: str, payment_id: str, body: PaymentInput, db: DB):
    staff = lock_staff(db, staff_id)
    payment = db.get(StaffPayment, payment_id)
    if payment is None or payment.staff_id != staff_id:
        raise HTTPException(404, "Payment not found")
    if body.id != payment_id:
        raise HTTPException(400, "Payment ID cannot be changed")
    payment = save_payment(db, staff, body, payment)
    db.commit()
    return payment_dict(payment)


@router.delete("/{staff_id}/payments/{payment_id}", status_code=204)
def remove_payment(staff_id: str, payment_id: str, db: DB):
    lock_staff(db, staff_id)
    payment = db.get(StaffPayment, payment_id)
    if payment is None or payment.staff_id != staff_id:
        raise HTTPException(404, "Payment not found")
    expense = db.get(Expense, payment.expense_id)
    db.delete(payment)
    db.flush()
    db.delete(expense)
    db.commit()


@router.post("/import")
def import_staff(body: StaffImport, db: DB):
    added = {"staff": 0, "payments": 0, "salaries": 0}
    if len({row.id for row in body.staff}) != len(body.staff) or len({row.id for row in body.payments}) != len(body.payments):
        raise HTTPException(400, "Device import contains duplicate record IDs. Review the device backup first.")
    for member in sorted(body.staff, key=lambda row: row.id or ""):
        if not member.id:
            raise HTTPException(400, "Imported staff must have their original ID")
        result = db.execute(insert_for(db, Staff).values(**member.model_dump()).on_conflict_do_nothing(index_elements=["id"]))
        added["staff"] += int(result.rowcount == 1)
    # Stable lock order prevents concurrent imports taking staff locks in reverse order.
    ids = sorted({member.id for member in body.staff} | {row.staff_id for row in body.salaries} | {row.staff_id for row in body.payments})
    locked = {identifier: lock_staff(db, identifier) for identifier in ids}
    for row in body.salaries:
        result = db.execute(insert_for(db, StaffSalary).values(**row.model_dump()).on_conflict_do_nothing(index_elements=["staff_id", "month"]))
        added["salaries"] += int(result.rowcount == 1)
    for row in body.payments:
        existing = db.get(StaffPayment, row.id)
        if existing is not None:
            if existing.staff_id != row.staff_id:
                raise HTTPException(409, "An imported payment ID belongs to a different staff member.")
            continue
        staff = locked[row.staff_id]
        if db.get(StaffSalary, (row.staff_id, row.month)) is None:
            db.add(StaffSalary(staff_id=row.staff_id, month=row.month, salary=row.salary))
            db.flush()
        save_payment(db, staff, row)
        added["payments"] += 1
    db.commit()
    return {"imported": added}
