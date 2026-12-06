from decimal import Decimal
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from datetime import date

Quantity = Annotated[Decimal, Field(gt=0, max_digits=9, decimal_places=3)]
Rate = Annotated[Decimal, Field(ge=0, max_digits=9, decimal_places=2)]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class CustomerInput(Input):
    name: Annotated[str, StringConstraints(min_length=1, max_length=120)]
    phone: Annotated[str, StringConstraints(pattern=r"^[0-9]{10}$")]
    milk: Quantity
    rate: Rate | None = None


class CustomerView(CustomerInput):
    model_config = ConfigDict(from_attributes=True)
    id: int
    rate: Rate


class RateInput(Input):
    rate: Rate


class AttendanceInput(Input):
    status: Literal["Present", "Absent"]
    milk: Quantity | None = None


class ExpenseInput(Input):
    category: Literal[
        "Feed & Nutrition",
        "Vaccination & Medicines",
        "Staff Management",
        "Farm Inventory"
    ]

    description: Annotated[
        str,
        StringConstraints(min_length=1, max_length=250)
    ]

    amount: Annotated[
        Decimal,
        Field(gt=0, max_digits=12, decimal_places=2)
    ]

    expense_date: date

    payment_status: Literal["Paid", "Unpaid"] = "Paid"

    paid_date: date | None = None


class PermanentDeleteInput(Input):
    confirm_name: Annotated[str, StringConstraints(min_length=1, max_length=120)]


class PurgeInactiveInput(Input):
    confirm: Literal["DELETE INACTIVE BUYERS"]
    customer_ids: list[Annotated[int, Field(gt=0)]] = Field(min_length=1, max_length=10000)
