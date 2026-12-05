from datetime import date
from decimal import Decimal
from sqlalchemy import Boolean, Date, ForeignKey, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column
from app.models import Base, Expense


class Staff(Base):
    __tablename__ = "dairy_staff"
    id: Mapped[str] = mapped_column(String(80), primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    phone: Mapped[str] = mapped_column(String(10), default="")
    duty: Mapped[str] = mapped_column(String(160), default="")
    notes: Mapped[str] = mapped_column(String(1000), default="")
    salary: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    active: Mapped[bool] = mapped_column(Boolean, default=True)


class StaffSalary(Base):
    __tablename__ = "dairy_staff_monthly_salaries"
    staff_id: Mapped[str] = mapped_column(ForeignKey(Staff.id), primary_key=True)
    month: Mapped[str] = mapped_column(String(7), primary_key=True)
    salary: Mapped[Decimal] = mapped_column(Numeric(12, 2))


class StaffPayment(Base):
    __tablename__ = "dairy_staff_payments"
    id: Mapped[str] = mapped_column(String(80), primary_key=True)
    staff_id: Mapped[str] = mapped_column(ForeignKey(Staff.id), index=True)
    staff_name: Mapped[str] = mapped_column(String(120))
    month: Mapped[str] = mapped_column(String(7))
    amount: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    paid_date: Mapped[date] = mapped_column(Date)
    mode: Mapped[str] = mapped_column(String(20))
    notes: Mapped[str] = mapped_column(String(1000), default="")
    expense_id: Mapped[int] = mapped_column(ForeignKey(Expense.id), unique=True)
