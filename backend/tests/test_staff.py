from concurrent.futures import ThreadPoolExecutor
from decimal import Decimal
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session
from app.main import app
from app.models import Base
from app.api.management import session, require_manager


@pytest.fixture
def staff_client(tmp_path):
    engine = create_engine("sqlite:///" + str(tmp_path / "staff.db"))
    @event.listens_for(engine, "connect")
    def constraints(connection, _): connection.execute("PRAGMA foreign_keys=ON")
    Base.metadata.create_all(engine)
    def local_session():
        with Session(engine) as db: yield db
    app.dependency_overrides[session] = local_session
    app.dependency_overrides[require_manager] = lambda: None
    client = TestClient(app)
    yield client
    client.close()
    app.dependency_overrides.clear()
    engine.dispose()


def member(client, **values):
    body = {"id": "staff-one", "name": "Test staff", "phone": "1234567890", "duty": "Feeding", "notes": "Saved note", "salary": "2000.00", **values}
    response = client.post("/api/staff", json=body)
    assert response.status_code == 201, response.text
    return response.json()


def pay(client, identifier="payment-one", **values):
    body = {"id": identifier, "month": "2026-12", "amount": "500.00", "paid_date": "2026-12-05", "mode": "Cash", "notes": "Partial salary", **values}
    return client.post("/api/staff/staff-one/payments", json=body)


def test_staff_and_payment_auth_required(staff_client):
    app.dependency_overrides.pop(require_manager)
    assert staff_client.get("/api/staff").status_code == 401
    assert staff_client.post("/api/staff/import", json={"staff": []}).status_code == 401


def test_salary_snapshot_replay_and_linked_report(staff_client):
    profile = member(staff_client)
    first = pay(staff_client)
    assert first.status_code == 201, first.text
    assert pay(staff_client, amount="500").status_code == 201
    profile["salary"] = "3000.00"
    assert staff_client.put("/api/staff/staff-one", json=profile).status_code == 200
    ledger = staff_client.get("/api/staff").json()
    assert len(ledger["payments"]) == 1
    assert Decimal(str(ledger["salaries"][0]["salary"])) == Decimal("2000")
    report = staff_client.get("/api/reports/2026/12").json()
    assert Decimal(str(report["total_expenses"])) == Decimal("500")
    assert report["expenses"][0]["category"] == "Staff Management"
    expense = report["expenses"][0]
    fields = {key: expense[key] for key in ["category", "description", "amount", "expense_date", "payment_status", "paid_date"]}
    assert staff_client.put(f"/api/expenses/{expense['id']}", json=fields).status_code == 409
    assert staff_client.delete(f"/api/expenses/{expense['id']}").status_code == 409


def test_edit_and_delete_payment_update_expense_atomically(staff_client):
    member(staff_client)
    assert pay(staff_client).status_code == 201
    body = {"id": "payment-one", "month": "2026-12", "amount": "750.25", "paid_date": "2027-01-02", "mode": "UPI", "notes": "Arrears paid next month"}
    assert staff_client.put("/api/staff/staff-one/payments/payment-one", json=body).status_code == 200
    assert staff_client.get("/api/reports/2026/12").json()["total_expenses"] == 0
    assert staff_client.get("/api/reports/2027/1").json()["total_expenses"] == 750.25
    assert staff_client.delete("/api/staff/staff-one/payments/payment-one").status_code == 204
    assert staff_client.get("/api/staff").json()["payments"] == []
    assert staff_client.get("/api/expenses").json() == []


def test_archive_keeps_history_and_restore(staff_client):
    profile = member(staff_client)
    assert pay(staff_client).status_code == 201
    profile["active"] = False
    assert staff_client.put("/api/staff/staff-one", json=profile).status_code == 200
    ledger = staff_client.get("/api/staff").json()
    assert ledger["staff"][0]["active"] is False
    assert len(ledger["payments"]) == 1
    assert pay(staff_client, "payment-two").status_code == 409
    profile["active"] = True
    assert staff_client.put("/api/staff/staff-one", json=profile).status_code == 200


def test_concurrent_payments_cannot_overpay(staff_client):
    member(staff_client)
    with ThreadPoolExecutor(max_workers=2) as pool:
        responses = list(pool.map(lambda identifier: pay(staff_client, identifier, amount="1500"), ["payment-one", "payment-two"]))
    assert sorted(response.status_code for response in responses) == [201, 409]
    assert len(staff_client.get("/api/staff").json()["payments"]) == 1
    assert len(staff_client.get("/api/expenses").json()) == 1
    assert staff_client.put("/api/staff/staff-one/salary/2026-12", json={"salary": "1000"}).status_code == 409


def test_import_is_idempotent_and_keeps_existing_cloud_edits(staff_client):
    data = {"staff": [{"id": "old-staff", "name": "Legacy staff", "salary": "2500"}],
            "payments": [{"id": "legacy-payment", "staff_id": "old-staff", "month": "2026-11", "salary": "2000", "amount": "1000", "paid_date": "2026-11-20", "mode": "Cash"}],
            "salaries": [{"staff_id": "old-staff", "month": "2026-11", "salary": "2000"}]}
    first = staff_client.post("/api/staff/import", json=data)
    assert first.status_code == 200, first.text
    profile = staff_client.get("/api/staff").json()["staff"][0]
    profile["name"] = "Updated cloud name"
    assert staff_client.put("/api/staff/old-staff", json=profile).status_code == 200
    second = staff_client.post("/api/staff/import", json=data)
    assert second.status_code == 200
    assert second.json()["imported"] == {"staff": 0, "payments": 0, "salaries": 0}
    ledger = staff_client.get("/api/staff").json()
    assert ledger["staff"][0]["name"] == "Updated cloud name"
    assert len(ledger["payments"]) == 1
    assert len(staff_client.get("/api/expenses").json()) == 1


def test_invalid_import_rolls_back_whole_batch(staff_client):
    data = {"staff": [{"id": "new-staff", "name": "Rollback", "salary": "100"}],
            "payments": [{"id": "too-much", "staff_id": "new-staff", "month": "2026-12", "salary": "100", "amount": "101", "paid_date": "2026-12-05"}]}
    assert staff_client.post("/api/staff/import", json=data).status_code == 409
    assert staff_client.get("/api/staff").json()["staff"] == []
    assert staff_client.get("/api/expenses").json() == []


def test_import_rejects_duplicate_ids_without_writes(staff_client):
    data = {"staff": [{"id": "same", "name": "One", "salary": "100"}, {"id": "same", "name": "Two", "salary": "100"}]}
    assert staff_client.post("/api/staff/import", json=data).status_code == 400
    assert staff_client.get("/api/staff").json()["staff"] == []


def test_payment_keeps_historical_name_after_profile_rename(staff_client):
    profile = member(staff_client)
    assert pay(staff_client).status_code == 201
    profile["name"] = "New profile name"
    assert staff_client.put("/api/staff/staff-one", json=profile).status_code == 200
    body = {"id": "payment-one", "month": "2026-12", "amount": "600", "paid_date": "2026-12-05", "mode": "Cash", "notes": "Edited amount"}
    response = staff_client.put("/api/staff/staff-one/payments/payment-one", json=body)
    assert response.status_code == 200
    assert response.json()["staff_name"] == "Test staff"
