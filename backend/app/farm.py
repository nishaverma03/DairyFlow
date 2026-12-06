"""Farm records and their report expenses are saved in one transaction."""
from datetime import date
from decimal import Decimal
from typing import Annotated
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field, ValidationError
from sqlalchemy import select, update
from app.api.management import DB, require_manager, insert_for
from app.models import Expense
from app.farm_models import FarmRecord

router = APIRouter(prefix="/api/farm", tags=["Farm expenses"], dependencies=[Depends(require_manager)])
Identifier = Annotated[str, Field(pattern=r"^[A-Za-z0-9_-]{1,80}$")]
Money = Annotated[Decimal, Field(ge=0, max_digits=12, decimal_places=2)]
Quantity = Annotated[Decimal, Field(ge=0, max_digits=12, decimal_places=3)]


class Fields(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class Feed(Fields):
    feedName: str = Field(min_length=1, max_length=120)
    quantity: Quantity
    unit: str = Field(default="kg", min_length=1, max_length=40)
    feedingDate: date
    cost: Money
    notes: str = Field(default="", max_length=1000)


class Medicine(Fields):
    medicine: str = Field(min_length=1, max_length=120)
    dateGiven: date
    cost: Money
    nextDose: date | None = None
    vetName: str = Field(default="", max_length=120)
    notes: str = Field(default="", max_length=1000)


class Inventory(Fields):
    itemName: str = Field(min_length=1, max_length=120)
    category: str = Field(default="", max_length=120)
    quantity: Quantity | None = None
    unit: str = Field(default="kg", max_length=40)
    purchaseDate: date
    expense: Money
    supplier: str = Field(default="", max_length=120)


CONFIG = {
    "feed": (Feed, "Feed & Nutrition", "feedName", "feedingDate", "cost"),
    "medicine": (Medicine, "Vaccination & Medicines", "medicine", "dateGiven", "cost"),
    "inventory": (Inventory, "Farm Inventory", "itemName", "purchaseDate", "expense"),
}


class RecordInput(Fields):
    id: Identifier
    data: dict


class ImportInput(Fields):
    records: list[RecordInput] = Field(max_length=5000)


def config_for(kind):
    if kind not in CONFIG:
        raise HTTPException(404, "Farm section not found")
    return CONFIG[kind]


def clean(kind, data):
    model = config_for(kind)[0]
    try:
        return model.model_validate(data).model_dump(mode="json")
    except ValidationError as error:
        first = error.errors()[0]
        raise HTTPException(422, f"{'.'.join(map(str, first['loc']))}: {first['msg']}") from error


def record_dict(row):
    return {"id": row.id, "data": row.data, "expense_id": row.expense_id}


def sync_expense(db, row):
    _, category, name, day, cost = config_for(row.kind)
    amount = Decimal(row.data[cost])
    expense = db.get(Expense, row.expense_id) if row.expense_id else None
    if amount == 0:
        if expense:
            row.expense_id = None
            db.flush()
            db.delete(expense)
        return
    expense = expense or Expense()
    expense.category = category
    expense.description = f"{category}: {row.data[name]}"
    expense.amount = amount
    expense.expense_date = date.fromisoformat(row.data[day])
    expense.payment_status = "Paid"
    expense.paid_date = expense.expense_date
    db.add(expense)
    db.flush()
    row.expense_id = expense.id


def create_record(db, kind, body, skip_existing=False):
    data = clean(kind, body.data)
    statement = insert_for(db, FarmRecord).values(kind=kind, id=body.id, data=data, deleted=False)
    inserted = db.execute(statement.on_conflict_do_nothing(index_elements=["kind", "id"]))
    row = db.get(FarmRecord, (kind, body.id))
    if inserted.rowcount == 0:
        if skip_existing:
            return row, False
        if row.deleted or row.data != data:
            raise HTTPException(409, "Record ID already exists. Reload records before retrying.")
        return row, False
    sync_expense(db, row)
    db.flush()
    return row, True


@router.get("/{kind}")
def records(kind: str, db: DB):
    config_for(kind)
    return [record_dict(row) for row in db.scalars(select(FarmRecord).where(FarmRecord.kind == kind, FarmRecord.deleted.is_(False)).order_by(FarmRecord.id.desc()))]


@router.post("/{kind}", status_code=201)
def add_record(kind: str, body: RecordInput, db: DB):
    config_for(kind)
    row, _ = create_record(db, kind, body)
    db.commit()
    return record_dict(row)


@router.post("/{kind}/import")
def import_records(kind: str, body: ImportInput, db: DB):
    config_for(kind)
    ids = [row.id for row in body.records]
    if len(ids) != len(set(ids)):
        raise HTTPException(400, "Duplicate record IDs in backup. Nothing was imported.")
    for record in body.records:
        clean(kind, record.data)
    imported = 0
    for record in sorted(body.records, key=lambda row: row.id):
        _, created = create_record(db, kind, record, skip_existing=True)
        imported += int(created)
    db.commit()
    return {"imported": imported, "skipped": len(ids) - imported}


def locked_record(db, kind, record_id):
    config_for(kind)
    result = db.execute(update(FarmRecord).where(FarmRecord.kind == kind, FarmRecord.id == record_id, FarmRecord.deleted.is_(False)).values(id=FarmRecord.id))
    if result.rowcount != 1:
        raise HTTPException(404, "Farm record not found")
    return db.get(FarmRecord, (kind, record_id))


@router.put("/{kind}/{record_id}")
def edit_record(kind: str, record_id: str, body: RecordInput, db: DB):
    if body.id != record_id:
        raise HTTPException(400, "Record ID cannot change")
    row = locked_record(db, kind, record_id)
    row.data = clean(kind, body.data)
    sync_expense(db, row)
    db.commit()
    return record_dict(row)


@router.delete("/{kind}/{record_id}", status_code=204)
def delete_record(kind: str, record_id: str, db: DB):
    row = locked_record(db, kind, record_id)
    expense = db.get(Expense, row.expense_id) if row.expense_id else None
    row.expense_id = None
    row.deleted = True
    db.flush()
    if expense:
        db.delete(expense)
    db.commit()
