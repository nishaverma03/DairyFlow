from datetime import date
from decimal import Decimal

from sqlalchemy import Boolean, Date, ForeignKey, Numeric, String
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    pass


class Customer(Base):
    __tablename__ = "dairy_customers"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    phone: Mapped[str] = mapped_column(String(10), unique=True)
    milk: Mapped[Decimal] = mapped_column(Numeric(9, 3))
    rate: Mapped[Decimal] = mapped_column(Numeric(9, 2))
    active: Mapped[bool] = mapped_column(Boolean, default=True)


class Attendance(Base):
    __tablename__ = "dairy_attendance"

    customer_id: Mapped[int] = mapped_column(ForeignKey(Customer.id), primary_key=True)
    day: Mapped[date] = mapped_column(Date, primary_key=True)
    status: Mapped[str] = mapped_column(String(7))
    milk: Mapped[Decimal] = mapped_column(Numeric(9, 3))
    rate: Mapped[Decimal] = mapped_column(Numeric(9, 2))


class MilkRate(Base):
    __tablename__ = "dairy_rates"

    day: Mapped[date] = mapped_column(Date, primary_key=True)
    rate: Mapped[Decimal] = mapped_column(Numeric(9, 2))

class AutomaticAttendanceCursor(Base):
    __tablename__ = "dairy_automatic_attendance"

    customer_id: Mapped[int] = mapped_column(ForeignKey(Customer.id), primary_key=True)
    next_day: Mapped[date] = mapped_column(Date)





class Expense(Base):
    __tablename__ = "dairy_expenses"

    id: Mapped[int] = mapped_column(primary_key=True)

    category: Mapped[str] = mapped_column(String(50))

    description: Mapped[str] = mapped_column(String(250))

    amount: Mapped[Decimal] = mapped_column(Numeric(12, 2))

    # Date on which the expense was incurred
    expense_date: Mapped[date] = mapped_column(Date)

    # Paid or Unpaid
    payment_status: Mapped[str] = mapped_column(
        String(10),
        default="Paid"
    )

    # Actual date of payment; empty for unpaid expenses
    paid_date: Mapped[date | None] = mapped_column(
        Date,
        nullable=True
    )
