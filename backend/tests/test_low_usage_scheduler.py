import asyncio
from datetime import datetime, timedelta
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from app.models import Base
from app import attendance_automation as attendance
from app import report_email as mail


def test_daily_attendance_deadline():
    now = datetime(2026, 12, 5, 23, 0, tzinfo=mail.IST)
    assert attendance.next_attendance_run(now) == datetime(2026, 12, 6, 0, 5, tzinfo=mail.IST)
    midnight = now.replace(hour=0, minute=0)
    assert attendance.next_attendance_run(midnight) == midnight.replace(minute=5)
    assert attendance.next_attendance_run(midnight.replace(minute=5)) == midnight.replace(minute=5) + timedelta(days=1)


def test_attendance_sleeps_before_any_query(monkeypatch):
    sleeps = []
    async def sleep(seconds):
        sleeps.append(seconds)
        raise asyncio.CancelledError()
    def unexpected(*args):
        pytest.fail('Attendance queried the database before the daily deadline')
    monkeypatch.setattr(attendance.asyncio, 'sleep', sleep)
    monkeypatch.setattr(attendance, 'mark_missing_absent', unexpected)
    with pytest.raises(asyncio.CancelledError):
        asyncio.run(attendance.attendance_loop(None))
    assert 1 <= sleeps[0] <= 86400


def test_email_waits_until_month_end_after_startup(monkeypatch):
    calls, sleeps = [], []
    for name in ['BREVO_API_KEY', 'REPORT_SENDER_EMAIL', 'REPORT_ADMIN_EMAIL']:
        monkeypatch.setenv(name, 'test-only')
    monkeypatch.setattr(mail, 'send_due_reports', lambda: calls.append('startup catch-up'))
    target = datetime.now(mail.IST) + timedelta(days=20)
    monkeypatch.setattr(mail, 'next_email_run', lambda: target)
    async def sleep(seconds):
        sleeps.append(seconds)
        raise asyncio.CancelledError()
    monkeypatch.setattr(mail.asyncio, 'sleep', sleep)
    with pytest.raises(asyncio.CancelledError):
        asyncio.run(mail.monthly_email_loop())
    assert calls == ['startup catch-up']
    assert sleeps[0] > 19 * 86400


def test_unconfigured_email_does_not_touch_database(monkeypatch):
    monkeypatch.setenv('BREVO_API_KEY', '')
    def unexpected():
        pytest.fail('Unconfigured email queried Neon')
    monkeypatch.setattr(mail, 'send_due_reports', unexpected)
    async def sleep(seconds):
        assert seconds == 86400
        raise asyncio.CancelledError()
    monkeypatch.setattr(mail.asyncio, 'sleep', sleep)
    with pytest.raises(asyncio.CancelledError):
        asyncio.run(mail.monthly_email_loop())


def test_email_deadline_and_retry_cursor(tmp_path, monkeypatch):
    engine = create_engine('sqlite:///' + str(tmp_path / 'schedule.db'))
    Base.metadata.create_all(engine)
    monkeypatch.setattr(mail, 'get_engine', lambda: engine)
    now = datetime(2026, 12, 5, 12, tzinfo=mail.IST)
    with Session(engine) as db:
        db.add(mail.ReportSchedule(id='monthly', next_month='2026-12', retry_after=0))
        db.commit()
    assert mail.next_email_run(now) == datetime(2026, 12, 31, 23, 55, tzinfo=mail.IST)
    overdue = datetime(2027, 1, 1, 1, tzinfo=mail.IST)
    assert mail.next_email_run(overdue) == overdue + timedelta(minutes=15)
    with Session(engine) as db:
        db.get(mail.ReportSchedule, 'monthly').retry_after = int((overdue + timedelta(minutes=30)).timestamp())
        db.commit()
    assert mail.next_email_run(overdue) == overdue + timedelta(minutes=30)
    engine.dispose()
