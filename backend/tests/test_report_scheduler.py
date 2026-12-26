from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
import json
from urllib.error import HTTPError
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from app.models import Base
from app.main import app
from app.api.management import require_manager
from app import report_email as mail


@pytest.fixture
def email_store(tmp_path, monkeypatch):
    engine = create_engine("sqlite:///" + str(tmp_path / "emails.db"))
    Base.metadata.create_all(engine)
    monkeypatch.setattr(mail, "get_engine", lambda: engine)
    monkeypatch.setenv("BREVO_API_KEY", "fake-key")
    monkeypatch.setenv("REPORT_SENDER_EMAIL", "sender@example.test")
    monkeypatch.setenv("REPORT_ADMIN_EMAIL", "admin@example.test")
    sent = []
    class Reply:
        def __init__(self, data): self.data = data
        def __enter__(self): return self
        def __exit__(self, *_): pass
        def read(self): return json.dumps(self.data).encode()
    def provider(request, **_):
        if request.get_method() == "POST":
            sent.append(json.loads(request.data))
            return Reply({"messageId": "fake-message"})
        return Reply({"events": [{"messageId": "fake-message", "event": "delivered", "date": "2026-12-31T18:26:00Z"}, {"messageId": "different-message", "event": "hardBounce"}]})
    monkeypatch.setattr(mail, "urlopen", provider)
    yield engine, sent
    engine.dispose()


def now(year, month, day, hour=0, minute=0):
    return datetime(year, month, day, hour, minute, tzinfo=mail.IST)


def test_month_end_and_no_duplicate(email_store):
    engine, sent = email_store
    mail.send_due_reports(now(2026, 12, 1))
    mail.send_due_reports(now(2026, 12, 31, 23, 54))
    assert sent == []
    mail.send_due_reports(now(2026, 12, 31, 23, 55))
    mail.send_due_reports(now(2027, 1, 1))
    assert len(sent) == 1
    assert sent[0]["attachment"][0]["name"] == "DairyFlow-2026-12.xlsx"
    with Session(engine) as db:
        assert db.get(mail.ReportSchedule, "monthly").next_month == "2027-01"
        assert db.get(mail.ReportDispatch, "scheduled:2026-12").status == "sent"


def test_idle_scheduler_sleeps_but_wakes_at_month_end(email_store):
    _, sent = email_store
    assert mail.send_due_reports(now(2026, 12, 1)) == 3600
    assert mail.send_due_reports(now(2026, 12, 31, 23, 54)) == 60
    assert sent == []
    assert mail.send_due_reports(now(2026, 12, 31, 23, 55)) == 3600
    assert len(sent) == 1


def test_scheduler_waits_for_persisted_retry(email_store):
    engine, sent = email_store
    mail.send_due_reports(now(2026, 12, 1))
    with Session(engine) as db:
        db.get(mail.ReportSchedule, "monthly").retry_after = int(now(2027, 1, 1, 0, 10).timestamp())
        db.commit()
    assert mail.send_due_reports(now(2027, 1, 1)) == 600
    assert sent == []


def test_restart_after_missed_window_catches_up(email_store):
    _, sent = email_store
    mail.send_due_reports(now(2026, 12, 5))
    mail.send_due_reports(now(2027, 1, 2, 10))
    mail.send_due_reports(now(2027, 1, 2, 11))
    assert len(sent) == 1
    assert "2026-12" in sent[0]["subject"]


def test_first_activation_does_not_send_old_months(email_store):
    _, sent = email_store
    mail.send_due_reports(now(2027, 1, 5))
    assert sent == []


def test_leap_and_non_leap_february(email_store):
    engine, sent = email_store
    for year, last in [(2027, 28), (2028, 29)]:
        with Session(engine) as db:
            saved = db.get(mail.ReportSchedule, "monthly")
            if saved: db.delete(saved)
            db.commit()
        mail.send_due_reports(now(year, 2, last, 23, 54))
        before = len(sent)
        mail.send_due_reports(now(year, 2, last, 23, 55))
        assert len(sent) == before + 1


def test_two_workers_send_only_one_email(email_store):
    _, sent = email_store
    mail.send_due_reports(now(2026, 12, 5))
    with ThreadPoolExecutor(max_workers=2) as pool:
        list(pool.map(lambda _: mail.send_due_reports(now(2026, 12, 31, 23, 55)), range(2)))
    assert len(sent) == 1


def test_timeout_is_not_retried_as_a_second_email(email_store, monkeypatch):
    engine, _ = email_store
    attempts = []
    def timeout(*_, **__):
        attempts.append(1)
        raise TimeoutError()
    monkeypatch.setattr(mail, "urlopen", timeout)
    mail.send_due_reports(now(2026, 12, 1))
    mail.send_due_reports(now(2026, 12, 31, 23, 55))
    mail.send_due_reports(now(2027, 1, 1))
    assert len(attempts) == 1
    with Session(engine) as db:
        assert db.get(mail.ReportDispatch, "scheduled:2026-12").status == "unknown"
        assert db.get(mail.ReportSchedule, "monthly").next_month == "2027-01"


def test_rejected_mail_has_bounded_delayed_retry(email_store, monkeypatch):
    engine, _ = email_store
    attempts = []
    def rejected(*_, **__):
        attempts.append(1)
        raise HTTPError("https://api.brevo.com", 401, "Denied", {}, None)
    monkeypatch.setattr(mail, "urlopen", rejected)
    mail.send_due_reports(now(2026, 12, 1))
    mail.send_due_reports(now(2026, 12, 31, 23, 55))
    mail.send_due_reports(now(2027, 1, 1, 0, 9))
    assert len(attempts) == 1
    mail.send_due_reports(now(2027, 1, 1, 0, 10))
    mail.send_due_reports(now(2027, 1, 1, 0, 25))
    mail.send_due_reports(now(2027, 1, 1, 0, 40))
    assert len(attempts) == 3
    with Session(engine) as db:
        assert db.get(mail.ReportDispatch, "scheduled:2026-12").status == "failed"
        assert db.get(mail.ReportSchedule, "monthly").next_month == "2027-01"


def test_delivery_status_is_authenticated_and_filters_message_id(email_store):
    mail.send_due_reports(now(2026, 12, 1))
    mail.send_due_reports(now(2026, 12, 31, 23, 55))
    client = TestClient(app)
    assert client.get("/api/report-email/status/2026/12").status_code == 401
    app.dependency_overrides[require_manager] = lambda: None
    try:
        response = client.get("/api/report-email/status/2026/12")
        assert response.status_code == 200, response.text
        assert response.json()["provider_status"] == "delivered"
        assert len(response.json()["events"]) == 1
        assert client.get("/api/report-email/status/2026/11").json()["send_status"] == "not_sent"
    finally:
        app.dependency_overrides.clear()
        client.close()


def test_malformed_provider_status_does_not_claim_delivery(email_store, monkeypatch):
    mail.send_due_reports(now(2026, 12, 1))
    mail.send_due_reports(now(2026, 12, 31, 23, 55))
    class Reply:
        def __enter__(self): return self
        def __exit__(self, *_): pass
        def read(self): return b"[]"
    monkeypatch.setattr(mail, "urlopen", lambda *_, **__: Reply())
    app.dependency_overrides[require_manager] = lambda: None
    client = TestClient(app)
    try:
        response = client.get("/api/report-email/status/2026/12")
        assert response.status_code == 200
        assert response.json()["provider_status"] == "unavailable"
    finally:
        app.dependency_overrides.clear()
        client.close()
