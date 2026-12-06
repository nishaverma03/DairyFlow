import os
import secrets
from dotenv import load_dotenv
load_dotenv()
from calendar import monthrange
from datetime import date
from decimal import Decimal, ROUND_HALF_UP
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path, Response
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import delete, select, update
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.auth import valid_session
from app.database import get_engine
from app.models import (Attendance, Customer, MilkRate, AutomaticAttendanceCursor, Expense,)
from app.attendance_automation import business_today
from app.schemas import (AttendanceInput, CustomerInput, CustomerView, RateInput, ExpenseInput, PermanentDeleteInput, PurgeInactiveInput,)

from app.farm_models import FarmRecord
from app.staff_models import StaffPayment

bearer = HTTPBearer(auto_error=False)


def require_manager(credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)]):
    if not credentials or not valid_session(credentials.credentials):
        raise HTTPException(401, "Sign in to continue", headers={"WWW-Authenticate": "Bearer"})



router = APIRouter(prefix="/api", dependencies=[Depends(require_manager)], tags=["Dairy management"])


def session():
    with Session(get_engine()) as db:
        yield db


DB = Annotated[Session, Depends(session)]
Year = Annotated[int, Path(ge=1, le=9999)]
Month = Annotated[int, Path(ge=1, le=12)]


def active_customer(db, customer_id):
    customer = db.get(Customer, customer_id)
    if not customer or not customer.active:
        raise HTTPException(404, "Customer not found")
    return customer


def effective_rate(db, day):
    rate = db.scalar(
        select(MilkRate.rate)
        .where(MilkRate.day <= day)
        .order_by(MilkRate.day.desc())
        .limit(1)
    )
    return Decimal("60.00") if rate is None else rate


def insert_for(db, model):
    return (
        sqlite_insert
        if db.get_bind().dialect.name == "sqlite"
        else pg_insert
    )(model)


@router.get("/rates/{day}")
def read_rate(day: date, db: DB):
    return {"day": day, "rate": effective_rate(db, day)}


@router.put("/rates/{day}")
def save_rate(day: date, body: RateInput, db: DB):
    stmt = insert_for(db, MilkRate).values(day=day, rate=body.rate)
    db.execute(
        stmt.on_conflict_do_update(
            index_elements=["day"],
            set_={"rate": body.rate},
        )
    )
    db.commit()
    return {"day": day, "rate": body.rate}


@router.get("/customers", response_model=list[CustomerView])
def list_customers(db: DB, inactive: bool = False):
    return db.scalars(
        select(Customer)
        .where(Customer.active.is_(not inactive))
        .order_by(Customer.id)
    ).all()


@router.post("/customers/purge-inactive")
def purge_inactive_customers(body: PurgeInactiveInput, db: DB):
    ids = sorted(set(body.customer_ids))
    # Lock exactly the inactive profiles reviewed by the admin; never active buyers.
    db.execute(update(Customer).where(Customer.id.in_(ids), Customer.active.is_(False)).values(id=Customer.id))
    current = db.scalars(select(Customer.id).where(Customer.id.in_(ids), Customer.active.is_(False))).all()
    if set(current) != set(ids):
        raise HTTPException(409, "Buyer list changed. Refresh and confirm deletion again.")
    db.execute(delete(Attendance).where(Attendance.customer_id.in_(ids)))
    db.execute(delete(AutomaticAttendanceCursor).where(AutomaticAttendanceCursor.customer_id.in_(ids)))
    db.execute(delete(Customer).where(Customer.id.in_(ids), Customer.active.is_(False)))
    db.commit()
    return {"deleted_count": len(ids)}


@router.get("/customers/{customer_id}", response_model=CustomerView)
def read_customer(customer_id: int, db: DB):
    return active_customer(db, customer_id)


def save_customer(db, customer):
    is_new = customer.id is None
    db.add(customer)
    try:
        db.flush()
        if is_new:
            db.add(AutomaticAttendanceCursor(customer_id=customer.id, next_day=business_today()))
        db.commit()
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(
            409,
            "Phone number already belongs to a customer",
        ) from error
    return customer


@router.post("/customers", response_model=CustomerView, status_code=201)
def add_customer(body: CustomerInput, db: DB):
    values = body.model_dump()
    if values["rate"] is None:
        values["rate"] = effective_rate(db, date.today())
    return save_customer(db, Customer(**values))


@router.put("/customers/{customer_id}", response_model=CustomerView)
def update_customer(customer_id: int, body: CustomerInput, db: DB):
    customer = active_customer(db, customer_id)

    for field, value in body.model_dump(exclude_none=True).items():
        setattr(customer, field, value)

    return save_customer(db, customer)


@router.delete("/customers/{customer_id}", status_code=204)
def archive_customer(customer_id: int, db: DB):
    customer = db.get(Customer, customer_id)
    if not customer:
        raise HTTPException(404, "Customer not found")

    customer.active = False
    db.commit()
    return Response(status_code=204)


@router.delete("/customers/{customer_id}/permanent", status_code=204)
def permanently_delete_customer(customer_id: int, db: DB, body: PermanentDeleteInput):
    # Lock the profile before removing dependent history in one transaction.
    db.execute(update(Customer).where(Customer.id == customer_id).values(id=Customer.id))
    customer = db.get(Customer, customer_id)
    if not customer:
        raise HTTPException(404, "Customer not found")
    if customer.active:
        raise HTTPException(409, "Deactivate this buyer before permanently deleting records")
    if body.confirm_name != customer.name:
        raise HTTPException(400, "Type the buyer's exact name to confirm deletion")
    db.execute(delete(Attendance).where(Attendance.customer_id == customer_id))
    db.execute(delete(AutomaticAttendanceCursor).where(AutomaticAttendanceCursor.customer_id == customer_id))
    db.delete(customer)
    db.commit()
    return Response(status_code=204)


@router.put("/customers/{customer_id}/attendance/{day}")
def mark_attendance(
    customer_id: int,
    day: date,
    body: AttendanceInput,
    db: DB,
):
    customer = active_customer(db, customer_id)

    # Absent means no milk delivered.
    # Present uses the custom quantity if supplied,
    # otherwise it uses the customer's regular quantity.
    if body.status == "Absent":
        milk_quantity = Decimal("0.000")
    else:
        milk_quantity = (
            body.milk
            if body.milk is not None
            else customer.milk
        )

    stmt = insert_for(db, Attendance).values(
        customer_id=customer_id,
        day=day,
        status=body.status,
        milk=milk_quantity,
        rate=customer.rate,
    )

    db.execute(
        stmt.on_conflict_do_update(
            index_elements=["customer_id", "day"],
            set_={
                "status": body.status,
                "milk": milk_quantity,
            },
        )
    )

    db.commit()
    saved = db.get(Attendance, (customer_id, day))

    return {
        "customer_id": customer_id,
        "day": day,
        "status": body.status,
        "milk": milk_quantity,
        "rate": saved.rate,
    }


@router.delete("/customers/{customer_id}/attendance/{day}", status_code=204)
def clear_attendance(customer_id: int, day: date, db: DB):
    active_customer(db, customer_id)

    db.execute(
        delete(Attendance).where(
            Attendance.customer_id == customer_id,
            Attendance.day == day,
        )
    )

    cursor = db.get(AutomaticAttendanceCursor, customer_id)
    if cursor and day < cursor.next_day:
        cursor.next_day = day
    db.commit()
    return Response(status_code=204)


def month_bounds(year, month):
    return (
        date(year, month, 1),
        date(year, month, monthrange(year, month)[1]),
    )


@router.get("/customers/{customer_id}/attendance/{year}/{month}")
def monthly_attendance(
    customer_id: int,
    year: Year,
    month: Month,
    db: DB,
):
    if db.get(Customer, customer_id) is None:
        raise HTTPException(404, "Customer not found")

    rows = db.scalars(
        select(Attendance)
        .where(
            Attendance.customer_id == customer_id,
            Attendance.day.between(*month_bounds(year, month)),
        )
        .order_by(Attendance.day)
    )

    return [
        {
            "day": r.day,
            "status": r.status,
            "milk": r.milk,
            "rate": r.rate,
        }
        for r in rows
    ]



@router.get("/reports/{year}/{month}")
def monthly_report(year: Year, month: Month, db: DB):
    start_date, end_date = month_bounds(year, month)

    # Fetch attendance and calculate milk sales
    rows = db.execute(
        select(Attendance, Customer.name, Customer.active)
        .join(Customer)
        .where(Attendance.day.between(start_date, end_date))
        .order_by(Customer.id, Attendance.day)
    )

    customers = {}
    deliveries = []

    for record, name, active in rows:
        amount = Decimal("0.00")

        if record.status == "Present":
            amount = (record.milk * record.rate).quantize(
                Decimal("0.01"), rounding=ROUND_HALF_UP
            )

        deliveries.append({
            "customer_id": record.customer_id,
            "name": name,
            "active": active,
            "day": record.day,
            "status": record.status,
            "milk": record.milk,
            "rate": record.rate,
            "amount": amount,
        })

        item = customers.setdefault(
            record.customer_id,
            {
                "customer_id": record.customer_id,
                "name": name,
                "active": active,
                "present": 0,
                "absent": 0,
                "litres": Decimal("0.000"),
                "amount": Decimal("0.00"),
            },
        )

        if record.status == "Present":
            item["present"] += 1
            item["litres"] += record.milk
            item["amount"] += amount
        else:
            item["absent"] += 1

    # Fetch expenses incurred during the selected month
    expense_rows = db.scalars(
        select(Expense)
        .where(Expense.expense_date.between(start_date, end_date))
        .order_by(Expense.expense_date, Expense.id)
    ).all()

    expenses = []
    category_totals = {}

    for expense in expense_rows:
        expenses.append({
            "id": expense.id,
            "category": expense.category,
            "description": expense.description,
            "amount": expense.amount,
            "expense_date": expense.expense_date,
            "payment_status": expense.payment_status,
            "paid_date": expense.paid_date,
        })

        category_totals[expense.category] = (
            category_totals.get(expense.category, Decimal("0.00"))
            + expense.amount
        )

    total_litres = sum(
        (item["litres"] for item in customers.values()),
        Decimal("0.000"),
    )

    total_amount = sum(
        (item["amount"] for item in customers.values()),
        Decimal("0.00"),
    )

    total_expenses = sum(
        (expense["amount"] for expense in expenses),
        Decimal("0.00"),
    )

    net_profit = total_amount - total_expenses

    return {
        "year": year,
        "month": month,
        "customers": list(customers.values()),
        "deliveries": deliveries,
        "total_litres": total_litres,
        "total_amount": total_amount,
        "expenses": expenses,
        "expense_categories": category_totals,
        "total_expenses": total_expenses,
        "net_profit": net_profit,
    }


    customers = {}
    deliveries = []

    for record, name, active in rows:
        amount = Decimal("0.00")
        if record.status == "Present":
            amount = (record.milk * record.rate).quantize(
                Decimal("0.01"), rounding=ROUND_HALF_UP
            )
        deliveries.append({
            "customer_id": record.customer_id,
            "name": name,
            "active": active,
            "day": record.day,
            "status": record.status,
            "milk": record.milk,
            "rate": record.rate,
            "amount": amount,
        })
        item = customers.setdefault(
            record.customer_id,
            {
                "customer_id": record.customer_id,
                "name": name,
                "active": active,
                "present": 0,
                "absent": 0,
                "litres": Decimal("0.000"),
                "amount": Decimal("0.00"),
            },
        )

        if record.status == "Present":
            item["present"] += 1
            item["litres"] += record.milk
            item["amount"] += amount
        else:
            item["absent"] += 1

    return {
        "year": year,
        "month": month,
        "customers": list(customers.values()),
        "deliveries": deliveries,
        "total_litres": sum(
            item["litres"] for item in customers.values()
        ),
        "total_amount": sum(
            item["amount"] for item in customers.values()
        ),
    }



#           EXPENSE MANAGEMENT  

def expense_to_dict(expense):
    return {
        "id": expense.id,
        "category": expense.category,
        "description": expense.description,
        "amount": expense.amount,
        "expense_date": expense.expense_date,
        "payment_status": expense.payment_status,
        "paid_date": expense.paid_date,
    }


def prepare_expense_data(body):
    values = body.model_dump()

    if values["payment_status"] == "Paid":
        if values["paid_date"] is None:
            values["paid_date"] = date.today()
    else:
        values["paid_date"] = None

    return values


@router.post("/expenses", status_code=201)
def add_expense(body: ExpenseInput, db: DB):
    expense = Expense(**prepare_expense_data(body))

    db.add(expense)
    db.commit()
    db.refresh(expense)

    return expense_to_dict(expense)


@router.get("/expenses")
def list_expenses(db: DB):
    expenses = db.scalars(
        select(Expense).order_by(
            Expense.expense_date.desc(),
            Expense.id.desc()
        )
    ).all()

    return [expense_to_dict(item) for item in expenses]


@router.put("/expenses/{expense_id}")
def update_expense(expense_id: int, body: ExpenseInput, db: DB):
    expense = db.get(Expense, expense_id)

    if not expense:
        raise HTTPException(404, "Expense not found")

    if db.scalar(select(StaffPayment.id).where(StaffPayment.expense_id == expense_id)):
        raise HTTPException(409, "Edit this salary payment from Staff Management to keep its history consistent.")
    if db.scalar(select(FarmRecord.id).where(FarmRecord.expense_id == expense_id)):
        raise HTTPException(409, "Edit this cost from its Feed, Medicine or Inventory record to keep reports consistent.")
    for field, value in prepare_expense_data(body).items():
        setattr(expense, field, value)

    db.commit()
    db.refresh(expense)

    return expense_to_dict(expense)


@router.delete("/expenses/{expense_id}", status_code=204)
def delete_expense(expense_id: int, db: DB):
    expense = db.get(Expense, expense_id)

    if not expense:
        raise HTTPException(404, "Expense not found")

    if db.scalar(select(StaffPayment.id).where(StaffPayment.expense_id == expense_id)):
        raise HTTPException(409, "Delete this salary payment from Staff Management to keep its history consistent.")
    if db.scalar(select(FarmRecord.id).where(FarmRecord.expense_id == expense_id)):
        raise HTTPException(409, "Delete this cost from its Feed, Medicine or Inventory record to keep reports consistent.")
    db.delete(expense)
    db.commit()

    return Response(status_code=204)
