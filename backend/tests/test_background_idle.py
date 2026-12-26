import asyncio
from datetime import datetime
from unittest.mock import Mock

import pytest

from app import attendance_automation as attendance
from app import report_email as mail


def test_attendance_waits_until_daily_deadline_before_next_pass(monkeypatch):
    class Clock(datetime):
        @classmethod
        def now(cls, tz):
            return cls(2026, 12, 30, 23, 40, tzinfo=tz)

    calls = []
    mark = Mock()

    async def sleep(seconds):
        calls.append(seconds)
        if len(calls) == 2:
            raise asyncio.CancelledError

    monkeypatch.setattr(attendance, "datetime", Clock)
    monkeypatch.setattr(attendance.asyncio, "sleep", sleep)
    monkeypatch.setattr(attendance, "mark_missing_absent", mark)
    engine = object()
    with pytest.raises(asyncio.CancelledError):
        asyncio.run(attendance.attendance_loop(engine))
    assert calls == [1500, 1500]
    mark.assert_called_once_with(engine)


@pytest.mark.parametrize("failed, expected_delay", [(False, 60), (True, 900)])
def test_email_loop_uses_due_time_and_backs_off_on_outage(monkeypatch, failed, expected_delay):
    for name in ("BREVO_API_KEY", "REPORT_SENDER_EMAIL", "REPORT_ADMIN_EMAIL"):
        monkeypatch.setenv(name, "test")
    send = Mock(side_effect=RuntimeError("offline")) if failed else Mock(return_value=60)
    monkeypatch.setattr(mail, "next_email_run", lambda: datetime.now(mail.IST) + __import__("datetime").timedelta(seconds=60))
    delays = []

    async def sleep(seconds):
        delays.append(seconds)
        raise asyncio.CancelledError

    monkeypatch.setattr(mail, "send_due_reports", send)
    monkeypatch.setattr(mail.asyncio, "sleep", sleep)
    with pytest.raises(asyncio.CancelledError):
        asyncio.run(mail.monthly_email_loop())
    assert abs(delays[0] - expected_delay) < 2
    send.assert_called_once_with()
