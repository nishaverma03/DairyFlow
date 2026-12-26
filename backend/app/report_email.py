import asyncio
import base64
import json
import logging
import os
from calendar import monthrange
from datetime import datetime, timedelta
from decimal import Decimal
from io import BytesIO
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen
from urllib.parse import urlencode
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill
from pydantic import BaseModel, Field
from sqlalchemy import Integer, String, update, select
from sqlalchemy.orm import Mapped, Session, mapped_column

from app.api.management import monthly_report, require_manager, Year, Month
from app.attendance_automation import IST, insert_for
from app.database import get_engine
from app.email_template import report_html
from app.models import Base


log = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/report-email",
    tags=["Report email"],
    dependencies=[Depends(require_manager)],
)


class ReportDispatch(Base):
    __tablename__ = "dairy_report_dispatches"

    key: Mapped[str] = mapped_column(String(100), primary_key=True)
    status: Mapped[str] = mapped_column(String(20))
    recipient: Mapped[str] = mapped_column(String(254))
    attempts: Mapped[int] = mapped_column(Integer, default=1)
    message_id: Mapped[str | None] = mapped_column(
        String(254), nullable=True
    )


class TestReportInput(BaseModel):
    year: int = Field(ge=1, le=9999)
    month: int = Field(ge=1, le=12)
    request_id: UUID


def mail_settings():
    names = [
        "BREVO_API_KEY",
        "REPORT_SENDER_EMAIL",
        "REPORT_ADMIN_EMAIL",
    ]

    values = [os.getenv(name, "").strip() for name in names]

    if not all(values):
        raise HTTPException(
            503,
            "Set BREVO_API_KEY, REPORT_SENDER_EMAIL and "
            "REPORT_ADMIN_EMAIL in Railway.",
        )

    if any("@" not in value for value in values[1:]):
        raise HTTPException(
            503,
            "The report sender or admin email address is invalid.",
        )

    return values


def excel_attachment(report, period):
    book = Workbook()

    header_fill = PatternFill("solid", fgColor="166044")
    header_font = Font(
        name="Calibri",
        bold=True,
        color="FFFFFF",
    )

    total_font = Font(bold=True)

    # --------------------------------------------------
    # SHEET 1: MONTHLY SUMMARY
    # --------------------------------------------------

    summary = book.active
    summary.title = "Monthly Summary"

    summary.append(["DairyFlow Monthly Report", period])
    summary.append([])

    summary.append([
        "Customer",
        "Delivered litres",
        "Present days",
        "Absent days",
        "Total purchased (INR)",
    ])

    for buyer in report["customers"]:
        summary.append([
            buyer["name"],
            buyer["litres"],
            buyer["present"],
            buyer["absent"],
            buyer["amount"],
        ])

    customer_total_row = summary.max_row + 1

    summary.append([
        "Total",
        report["total_litres"],
        sum(b["present"] for b in report["customers"]),
        sum(b["absent"] for b in report["customers"]),
        report["total_amount"],
    ])

    summary.append([])
    financial_header_row = summary.max_row + 1

    summary.append([
        "Financial Summary",
        "Amount (INR)",
    ])

    sales_row = summary.max_row + 1
    summary.append([
        "Total Milk Sales",
        report["total_amount"],
    ])

    for category in ["Feed & Nutrition", "Vaccination & Medicines", "Staff Management", "Farm Inventory"]:
        summary.append([category, report["expense_categories"].get(category, Decimal("0.00"))])

    expenses_row = summary.max_row + 1
    summary.append([
        "Total Expenses",
        report["total_expenses"],
    ])

    profit_row = summary.max_row + 1
    summary.append([
        "Net Profit / Loss",
        report["net_profit"],
    ])

    # --------------------------------------------------
    # SHEET 2: DELIVERY DETAILS
    # --------------------------------------------------

    detail = book.create_sheet("Deliveries")

    detail.append([
        "Date",
        "Customer",
        "Attendance",
        "Actual litres",
        "Saved rate (INR/L)",
        "Amount (INR)",
    ])

    for row in report["deliveries"]:
        detail.append([
            row["day"].isoformat(),
            row["name"],
            row["status"],
            row["milk"],
            row["rate"],
            row["amount"],
        ])

    # --------------------------------------------------
    # SHEET 3: EXPENSE DETAILS
    # --------------------------------------------------

    expenses_sheet = book.create_sheet("Expenses")

    expenses_sheet.append([
        "Date",
        "Category",
        "Description",
        "Amount (INR)",
        "Payment Status",
        "Paid Date",
    ])

    for expense in report["expenses"]:
        expenses_sheet.append([
            expense["expense_date"].isoformat(),
            expense["category"],
            expense["description"],
            expense["amount"],
            expense["payment_status"],
            (
                expense["paid_date"].isoformat()
                if expense["paid_date"]
                else ""
            ),
        ])

    expense_total_row = expenses_sheet.max_row + 1

    expenses_sheet.append([
        "Total Expenses",
        "",
        "",
        report["total_expenses"],
        "",
        "",
    ])

    # --------------------------------------------------
    # SHEET 4: EXPENSE CATEGORY BREAKDOWN
    # --------------------------------------------------

    categories = book.create_sheet("Expense Categories")

    categories.append([
        "Expense Category",
        "Total Amount (INR)",
    ])

    for category, amount in report["expense_categories"].items():
        categories.append([category, amount])

    category_total_row = categories.max_row + 1

    categories.append([
        "Total Expenses",
        report["total_expenses"],
    ])

    # --------------------------------------------------
    # COMMON FORMATTING
    # --------------------------------------------------

    sheets_and_headers = [
        (summary, [3, financial_header_row]),
        (detail, [1]),
        (expenses_sheet, [1]),
        (categories, [1]),
    ]

    for sheet, header_rows in sheets_and_headers:

        sheet.freeze_panes = "A2"

        # Keep text values as text to prevent formula injection.
        for row in sheet.iter_rows():
            for cell in row:
                if isinstance(cell.value, str):
                    cell.data_type = "s"

        # Format header rows.
        for header_row in header_rows:
            for cell in sheet[header_row]:
                cell.font = header_font
                cell.fill = header_fill

        # Automatically adjust column widths.
        for column in sheet.columns:
            max_length = max(
                (
                    len(str(cell.value))
                    if cell.value is not None
                    else 0
                )
                for cell in column
            )

            letter = column[0].column_letter

            sheet.column_dimensions[letter].width = min(
                max(max_length + 3, 15),
                35,
            )

    # --------------------------------------------------
    # CURRENCY FORMATTING
    # --------------------------------------------------

    currency_format = "#,##0.00"

    # Monthly customer totals.
    for row in summary.iter_rows(
        min_row=4,
        max_row=customer_total_row,
        min_col=5,
        max_col=5,
    ):
        row[0].number_format = currency_format

    # Financial summary.
    for row in summary.iter_rows(
        min_row=sales_row,
        max_row=profit_row,
        min_col=2,
        max_col=2,
    ):
        row[0].number_format = currency_format

    # Delivery rates and amounts.
    for row in detail.iter_rows(
        min_row=2,
        min_col=5,
        max_col=6,
    ):
        for cell in row:
            cell.number_format = currency_format

    # Expense amounts.
    for row in expenses_sheet.iter_rows(
        min_row=2,
        min_col=4,
        max_col=4,
    ):
        row[0].number_format = currency_format

    # Expense category amounts.
    for row in categories.iter_rows(
        min_row=2,
        min_col=2,
        max_col=2,
    ):
        row[0].number_format = currency_format

    # --------------------------------------------------
    # HIGHLIGHT TOTALS
    # --------------------------------------------------

    for cell in summary[customer_total_row]:
        cell.font = total_font

    for cell in summary[profit_row]:
        cell.font = total_font

    for cell in expenses_sheet[expense_total_row]:
        cell.font = total_font

    for cell in categories[category_total_row]:
        cell.font = total_font

    # --------------------------------------------------
    # CREATE EXCEL FILE
    # --------------------------------------------------

    output = BytesIO()
    book.save(output)

    return output.getvalue()


def claim_dispatch(key, recipient):
    with Session(get_engine()) as db:

        result = db.execute(
            insert_for(db, ReportDispatch).values(
                key=key,
                recipient=recipient,
                status="sending",
                attempts=1,
            ).on_conflict_do_nothing(
                index_elements=["key"]
            )
        )

        claimed = result.rowcount == 1

        if not claimed:
            saved = db.get(ReportDispatch, key)

            if saved.status == "failed" and saved.attempts < 3:

                result = db.execute(
                    update(ReportDispatch)
                    .where(
                        ReportDispatch.key == key,
                        ReportDispatch.status == "failed",
                        ReportDispatch.attempts == saved.attempts,
                    )
                    .values(
                        status="sending",
                        recipient=recipient,
                        attempts=saved.attempts + 1,
                    )
                )

                claimed = result.rowcount == 1

        db.commit()

        return claimed


def finish_dispatch(key, status, message_id=None):
    with Session(get_engine()) as db:

        db.execute(
            update(ReportDispatch)
            .where(ReportDispatch.key == key)
            .values(
                status=status,
                message_id=message_id,
            )
        )

        db.commit()


def send_monthly_report(year, month, key, test=False):

    api_key, sender, recipient = mail_settings()

    if not claim_dispatch(key, recipient):

        with Session(get_engine()) as db:
            saved = db.get(ReportDispatch, key)

            if saved.status == "sent":
                return {
                    "status": "accepted",
                    "recipient": saved.recipient,
                    "month": f"{year:04d}-{month:02d}",
                }

        raise HTTPException(
            409,
            "This send is in progress or needs checking in "
            "Brevo history before retrying.",
        )

    period = f"{year:04d}-{month:02d}"

    try:

        with Session(get_engine()) as db:
            report = monthly_report(year, month, db)

        attachment = excel_attachment(report, period)

        payload = {
            "sender": {
                "name": "DairyFlow",
                "email": sender,
            },
            "to": [
                {"email": recipient}
            ],
            "subject": (
                f"{'[TEST] ' if test else ''}"
                f"DairyFlow monthly report - {period}"
            ),
            "textContent": (
                f"DairyFlow report for {period}\n\n"
                f"Total milk delivered: "
                f"{report['total_litres']} litres\n"
                f"Total milk sales: "
                f"INR {report['total_amount']:.2f}\n"
                f"Total expenses: "
                f"INR {report['total_expenses']:.2f}\n"
                f"Net profit/loss: "
                f"INR {report['net_profit']:.2f}\n\n"
                "The attached Excel file contains customer "
                "totals, delivery details, expenses and "
                "category-wise expense breakdown."
            ),
            "htmlContent": report_html(
                report,
                year,
                month,
                test=test,
            ),
            "attachment": [
                {
                    "name": f"DairyFlow-{period}.xlsx",
                    "content": base64.b64encode(
                        attachment
                    ).decode("ascii"),
                }
            ],
        }

        request = Request(
            "https://api.brevo.com/v3/smtp/email",
            data=json.dumps(payload).encode(),
            method="POST",
            headers={
                "api-key": api_key,
                "Content-Type": "application/json",
                "Accept": "application/json",
            },
        )

    except Exception:
        finish_dispatch(key, "failed")
        raise

    try:

        with urlopen(request, timeout=30) as response:
            result = json.load(response)

        if not isinstance(result, dict):
            raise ValueError("Invalid Brevo response")
        message_id = result.get("messageId")

        if not message_id:
            raise ValueError("No Brevo message ID")

    except HTTPError as error:

        # Explicit 4xx rejection is safe to retry after
        # configuration is corrected.
        finish_dispatch(
            key,
            "failed" if 400 <= error.code < 500 else "unknown",
        )

        raise HTTPException(
            502,
            f"Brevo rejected the email (HTTP {error.code}). "
            "Check sender verification, API permissions "
            "and account activation.",
        )

    except (URLError, TimeoutError, OSError, ValueError):

        finish_dispatch(key, "unknown")

        raise HTTPException(
            502,
            "Delivery status is uncertain. Check Brevo email "
            "history before retrying to avoid duplicate emails.",
        )

    finish_dispatch(key, "sent", str(message_id))

    return {
        "status": "accepted",
        "recipient": recipient,
        "month": period,
    }


@router.post("/test")
def send_test_report(body: TestReportInput):
    return send_monthly_report(
        body.year,
        body.month,
        f"test:{body.request_id}",
        test=True,
    )


class ReportSchedule(Base):
    __tablename__ = "dairy_monthly_email_schedule"
    id: Mapped[str] = mapped_column(String(20), primary_key=True)
    next_month: Mapped[str] = mapped_column(String(7))
    retry_after: Mapped[int] = mapped_column(Integer, default=0)


def next_period(period):
    year, month = map(int, period.split("-"))
    return f"{year + (month == 12):04d}-{month % 12 + 1:02d}"


def period_due(period):
    year, month = map(int, period.split("-"))
    return datetime(year, month, monthrange(year, month)[1], 23, 55, tzinfo=IST)


def scheduled_report_month(now):
    """Latest eligible period, including catch-up after month-end downtime."""
    local = now.astimezone(IST)
    current = f"{local.year:04d}-{local.month:02d}"
    if local >= period_due(current):
        return local.year, local.month
    return (local.year - 1, 12) if local.month == 1 else (local.year, local.month - 1)


def send_due_reports(now=None):
    """Process due work and return seconds until the next useful check."""
    now = (now or datetime.now(IST)).astimezone(IST)
    current = f"{now.year:04d}-{now.month:02d}"
    timestamp = int(now.timestamp())
    # First activation starts with this month, never a surprise historical batch.
    with Session(get_engine()) as db:
        db.execute(insert_for(db, ReportSchedule).values(id="monthly", next_month=current, retry_after=0).on_conflict_do_nothing(index_elements=["id"]))
        db.commit()
    for _ in range(3):
        with Session(get_engine()) as db:
            schedule = db.get(ReportSchedule, "monthly")
            period = schedule.next_month
            if now < period_due(period) or timestamp < schedule.retry_after:
                wake_at = max(period_due(period).timestamp(), schedule.retry_after)
                return max(1, min(3600, wake_at - now.timestamp()))
        year, month = map(int, period.split("-"))
        key = "scheduled:" + period
        try:
            send_monthly_report(year, month, key)
        except HTTPException:
            # The persisted dispatch distinguishes a rejection from uncertain delivery.
            pass
        with Session(get_engine()) as db:
            dispatch = db.get(ReportDispatch, key)
            if dispatch is None or dispatch.status == "sending":
                return 900
            terminal = dispatch.status in {"sent", "unknown"} or dispatch.status == "failed" and dispatch.attempts >= 3
            db.execute(update(ReportSchedule).where(ReportSchedule.id == "monthly", ReportSchedule.next_month == period).values(
                next_month=next_period(period) if terminal else period,
                retry_after=0 if terminal else timestamp + 900,
            ))
            db.commit()
            if dispatch.status != "sent":
                log.warning("Scheduled report %s needs delivery/configuration review", period)
            if not terminal:
                return 900
    return 900


@router.get("/status/{year}/{month}")
def report_status(year: Year, month: Month, request_id: UUID | None = None):
    period = f"{year:04d}-{month:02d}"
    key = f"test:{request_id}" if request_id else "scheduled:" + period
    with Session(get_engine()) as db:
        saved = db.get(ReportDispatch, key)
        schedule = db.get(ReportSchedule, "monthly")
        result = {
            "month": period, "send_status": saved.status if saved else "not_sent",
            "provider_status": "not_checked", "events": [],
            "scheduled_at": period_due(period).isoformat(),
            "next_scheduled_month": schedule.next_month if schedule else None,
        }
        message_id = saved.message_id if saved else None
    if not message_id:
        return result
    api_key = os.getenv("BREVO_API_KEY", "").strip()
    if not api_key:
        result["provider_status"] = "unavailable"
        return result
    query = urlencode({"messageId": message_id, "limit": 50, "sort": "desc"})
    request = Request("https://api.brevo.com/v3/smtp/statistics/events?" + query,
                      headers={"api-key": api_key, "Accept": "application/json"})
    try:
        with urlopen(request, timeout=10) as response:
            data = json.load(response)
            if not isinstance(data, dict):
                raise ValueError("Invalid events response")
            events = data.get("events", [])
        if not isinstance(events, list):
            raise ValueError("Invalid events response")
        matching = [event for event in events if isinstance(event, dict) and event.get("messageId") == message_id]
        result["events"] = [{"event": event.get("event"), "date": event.get("date"), "reason": str(event.get("reason", ""))[:250]} for event in matching]
        types = {str(event.get("event", "")).lower().replace("_", "") for event in matching}
        if types & {"hardbounce", "blocked", "invalid", "error"}:
            result["provider_status"] = "failed"
        elif types & {"delivered", "opened", "uniqueopened", "clicks"}:
            result["provider_status"] = "delivered"
        elif types & {"deferred", "softbounce"}:
            result["provider_status"] = "deferred"
        else:
            result["provider_status"] = "pending"
    except (HTTPError, URLError, TimeoutError, OSError, ValueError):
        result["provider_status"] = "unavailable"
    return result


def next_email_run(now=None):
    """Read the persisted cursor only after startup or an actual scheduled attempt."""
    local = (now or datetime.now(IST)).astimezone(IST)
    with Session(get_engine()) as db:
        schedule = db.get(ReportSchedule, "monthly")
        if schedule is None:
            return period_due(f"{local.year:04d}-{local.month:02d}")
        due = period_due(schedule.next_month)
        if due > local:
            return due
        retry = datetime.fromtimestamp(schedule.retry_after, IST)
        # Catch-up, an in-flight dispatch, or a provider rejection: avoid tight loops.
        return max(local + timedelta(minutes=15), retry)


async def monthly_email_loop():
    while True:
        if not all(os.getenv(name, "").strip() for name in ["BREVO_API_KEY", "REPORT_SENDER_EMAIL", "REPORT_ADMIN_EMAIL"]):
            # Configuration changes require deployment; this wait never touches Neon.
            await asyncio.sleep(86400)
            continue
        try:
            # One startup pass preserves the existing restart catch-up behaviour.
            await asyncio.to_thread(send_due_reports)
            target = await asyncio.to_thread(next_email_run)
        except Exception:
            log.warning("Monthly report scheduler failed; retrying in 15 minutes without a new dispatch key")
            target = datetime.now(IST) + timedelta(minutes=15)
        # Sleep in memory until the real deadline, without querying the database.
        await asyncio.sleep(max(1, (target - datetime.now(IST)).total_seconds()))
