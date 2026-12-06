from sqlalchemy import Boolean, ForeignKey, JSON, String
from sqlalchemy.orm import Mapped, mapped_column
from app.models import Base


class FarmRecord(Base):
    __tablename__ = "dairy_farm_records"
    kind: Mapped[str] = mapped_column(String(20), primary_key=True)
    id: Mapped[str] = mapped_column(String(80), primary_key=True)
    data: Mapped[dict] = mapped_column(JSON)
    expense_id: Mapped[int | None] = mapped_column(ForeignKey("dairy_expenses.id"), unique=True, nullable=True)
    # Retain the ID so re-importing a device backup cannot resurrect deleted costs.
    deleted: Mapped[bool] = mapped_column(Boolean, default=False)
