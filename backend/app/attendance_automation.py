import asyncio
import logging
from datetime import datetime, timedelta, timezone
from decimal import Decimal

from sqlalchemy import select, update
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlalchemy.orm import Session

from app.database import get_engine
from app.models import Attendance, AutomaticAttendanceCursor, Customer

IST = timezone(timedelta(hours=5, minutes=30))
log = logging.getLogger(__name__)


def business_today():
    return datetime.now(IST).date()


def insert_for(db, model):
    return (sqlite_insert if db.get_bind().dialect.name == "sqlite" else pg_insert)(model)


def mark_missing_absent(engine=None, today=None):
    engine = engine or get_engine()
    today = today or business_today()
    # A date becomes eligible at midnight after its 24-hour grace period.
    eligible = today - timedelta(days=2)
    with Session(engine) as db:
        active_ids = db.scalars(select(Customer.id).where(Customer.active.is_(True))).all()
        for customer_id in active_ids:
            db.execute(insert_for(db, AutomaticAttendanceCursor).values(
                customer_id=customer_id, next_day=today,
            ).on_conflict_do_nothing(index_elements=["customer_id"]))
        db.commit()

    for customer_id in active_ids:
        with Session(engine) as db:
            customer = db.get(Customer, customer_id)
            cursor = db.get(AutomaticAttendanceCursor, customer_id)
            if not customer or not customer.active or cursor.next_day > eligible:
                continue
            # Bound each transaction while catching up after downtime.
            end = min(eligible, cursor.next_day + timedelta(days=30))
            start = cursor.next_day
            day = start
            while day <= end:
                db.execute(insert_for(db, Attendance).values(
                    customer_id=customer_id, day=day, status="Absent",
                    milk=Decimal("0.000"), rate=customer.rate,
                ).on_conflict_do_nothing(index_elements=["customer_id", "day"]))
                day += timedelta(days=1)
            db.execute(update(AutomaticAttendanceCursor).where(
                AutomaticAttendanceCursor.customer_id == customer_id,
                AutomaticAttendanceCursor.next_day == start,
            ).values(next_day=end + timedelta(days=1)))
            db.commit()


def next_attendance_run(now=None):
    local = (now or datetime.now(IST)).astimezone(IST)
    target = local.replace(hour=0, minute=5, second=0, microsecond=0)
    return target if target > local else target + timedelta(days=1)


async def attendance_loop(engine):
    # Startup catch-up is handled by lifespan. No database polling while waiting.
    target = next_attendance_run()
    while True:
        await asyncio.sleep(max(1, (target - datetime.now(IST)).total_seconds()))
        try:
            await asyncio.to_thread(mark_missing_absent, engine)
            target = next_attendance_run()
        except Exception:
            log.exception("Automatic attendance failed. Will retry in 15 minutes.")
            target = datetime.now(IST) + timedelta(minutes=15)
