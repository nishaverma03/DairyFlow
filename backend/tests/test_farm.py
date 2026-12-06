from datetime import date
from decimal import Decimal
from io import BytesIO
from openpyxl import load_workbook
from sqlalchemy import select
from app.models import Attendance, Customer, Expense
from app.farm_models import FarmRecord
from app.api.management import require_manager
from app.main import app
from app.report_email import excel_attachment


FEED = {'feedName': 'Hay', 'quantity': '10', 'unit': 'kg', 'feedingDate': '2026-12-05', 'cost': '100.25'}
MEDICINE = {'medicine': 'Vaccine', 'dateGiven': '2026-12-05', 'cost': '50.50'}
INVENTORY = {'itemName': 'Bucket', 'purchaseDate': '2026-12-05', 'expense': '25.25'}


def test_farm_costs_in_reports_and_excel(client, db_session):
    customer = Customer(name='Buyer', phone='1234567890', milk=1, rate=55)
    db_session.add(customer)
    db_session.flush()
    db_session.add(Attendance(customer_id=customer.id, day=date(2026, 12, 5), status='Present', milk=10, rate=55))
    db_session.add(Expense(category='Staff Management', description='Salary', amount=40, expense_date=date(2026, 12, 5), payment_status='Paid', paid_date=date(2026, 12, 5)))
    db_session.commit()
    for kind, data in [('feed', FEED), ('medicine', MEDICINE), ('inventory', INVENTORY)]:
        body = {'id': 'purchase-1', 'data': data}
        response = client.post('/api/farm/' + kind, json=body)
        assert response.status_code == 201, response.text
        assert response.json()['expense_id']
        assert client.post('/api/farm/' + kind, json=body).status_code == 201
        assert len(client.get('/api/farm/' + kind).json()) == 1
    report = client.get('/api/reports/2026/12').json()
    assert float(report['total_amount']) == 550
    assert float(report['total_expenses']) == 216
    assert float(report['net_profit']) == 334
    assert {k: float(v) for k, v in report['expense_categories'].items()} == {
        'Feed & Nutrition': 100.25, 'Vaccination & Medicines': 50.5, 'Staff Management': 40, 'Farm Inventory': 25.25,
    }
    # Email workbook uses the same canonical report values (dates and Decimals).
    from app.api.management import monthly_report
    canonical = monthly_report(2026, 12, db_session)
    attachment = excel_attachment(canonical, '2026-12')
    book = load_workbook(BytesIO(attachment))
    assert book.sheetnames == ['Monthly Summary', 'Deliveries', 'Expenses', 'Expense Categories']
    summary = {row[0]: row[1] for row in book['Monthly Summary'].values if row[0]}
    assert summary['Feed & Nutrition'] == 100.25
    assert summary['Vaccination & Medicines'] == 50.5
    assert summary['Farm Inventory'] == 25.25
    assert summary['Total Expenses'] == 216
    assert summary['Net Profit / Loss'] == 334
    assert book['Expenses'].max_row == 6


def test_edit_delete_zero_cost_and_month_changes_are_atomic(client, db_session):
    saved = client.post('/api/farm/feed', json={'id': 'hay', 'data': FEED}).json()
    expense_id = saved['expense_id']
    body = {'id': 'hay', 'data': {**FEED, 'cost': '200', 'feedingDate': '2026-11-20'}}
    assert client.put('/api/farm/feed/hay', json=body).status_code == 200
    assert float(client.get('/api/reports/2026/12').json()['total_expenses']) == 0
    assert float(client.get('/api/reports/2026/11').json()['total_expenses']) == 200
    assert len(client.get('/api/expenses').json()) == 1
    raw = {'category': 'Feed & Nutrition', 'description': 'Bypass', 'amount': 1, 'expense_date': '2026-11-20'}
    assert client.put(f'/api/expenses/{expense_id}', json=raw).status_code == 409
    assert client.delete(f'/api/expenses/{expense_id}').status_code == 409
    body['data']['cost'] = '0'
    assert client.put('/api/farm/feed/hay', json=body).json()['expense_id'] is None
    assert client.get('/api/expenses').json() == []
    body['data']['cost'] = '20.75'
    assert client.put('/api/farm/feed/hay', json=body).json()['expense_id']
    assert client.delete('/api/farm/feed/hay').status_code == 204
    assert client.get('/api/farm/feed').json() == []
    assert client.get('/api/expenses').json() == []
    assert client.post('/api/farm/feed', json=body).status_code == 409
    db_session.expire_all()
    assert db_session.get(FarmRecord, ('feed', 'hay')).deleted is True


def test_import_is_repeatable_preserves_edits_and_deleted_records(client, db_session):
    backup = {'records': [{'id': 'old-1', 'data': FEED}, {'id': 'old-2', 'data': FEED}]}
    assert client.post('/api/farm/feed/import', json=backup).json() == {'imported': 2, 'skipped': 0}
    edit = {'id': 'old-1', 'data': {**FEED, 'cost': '7'}}
    assert client.put('/api/farm/feed/old-1', json=edit).status_code == 200
    assert client.delete('/api/farm/feed/old-2').status_code == 204
    assert client.post('/api/farm/feed/import', json=backup).json() == {'imported': 0, 'skipped': 2}
    assert float(client.get('/api/reports/2026/12').json()['total_expenses']) == 7
    assert len(db_session.scalars(select(Expense)).all()) == 1


def test_invalid_import_has_no_partial_expenses(client, db_session):
    payload = {'records': [{'id': 'valid', 'data': FEED}, {'id': 'invalid', 'data': {**FEED, 'cost': '-2'}}]}
    assert client.post('/api/farm/feed/import', json=payload).status_code == 422
    assert client.get('/api/farm/feed').json() == []
    assert client.get('/api/expenses').json() == []
    payload['records'][1] = payload['records'][0]
    assert client.post('/api/farm/feed/import', json=payload).status_code == 400
    assert client.post('/api/farm/unknown', json={'id': 'x', 'data': FEED}).status_code == 404
    assert client.post('/api/farm/medicine', json={'id': 'bad', 'data': {**MEDICINE, 'dateGiven': 'bad'}}).status_code == 422


def test_farm_requires_auth(client):
    app.dependency_overrides.pop(require_manager)
    assert client.get('/api/farm/feed').status_code == 401
    assert client.post('/api/farm/feed', json={'id': 'x', 'data': FEED}).status_code == 401
    assert client.post('/api/farm/feed/import', json={'records': []}).status_code == 401
    assert client.put('/api/farm/feed/x', json={'id': 'x', 'data': FEED}).status_code == 401
    assert client.delete('/api/farm/feed/x').status_code == 401


def test_kilogram_default_and_legacy_units_are_preserved(client):
    data = {k: v for k, v in FEED.items() if k != 'unit'}
    saved = client.post('/api/farm/feed', json={'id': 'kg-default', 'data': data})
    assert saved.status_code == 201
    assert saved.json()['data']['unit'] == 'kg'
    legacy = {'records': [{'id': 'legacy-tonne', 'data': {**data, 'unit': 'tonne'}}]}
    assert client.post('/api/farm/feed/import', json=legacy).status_code == 200
    rows = client.get('/api/farm/feed').json()
    assert next(row for row in rows if row['id'] == 'legacy-tonne')['data']['unit'] == 'tonne'
