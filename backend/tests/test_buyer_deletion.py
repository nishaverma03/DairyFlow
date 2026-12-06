from datetime import date
from sqlalchemy import select
from app.models import Attendance, Customer, AutomaticAttendanceCursor
from app.api.management import require_manager
from app.main import app


def test_deactivation_preserves_reports_and_permanent_delete_is_guarded(client, db_session):
    buyer = client.post('/api/customers', json={
        'name': 'Test Buyer', 'phone': '1234567890', 'milk': '2', 'rate': '55'
    }).json()
    other = client.post('/api/customers', json={
        'name': 'Keep Buyer', 'phone': '1234567891', 'milk': '1', 'rate': '55'
    }).json()
    day = date.today()
    for row in [buyer, other]:
        db_session.add(Attendance(customer_id=row['id'], day=day, status='Present', milk=2, rate=55))
    db_session.commit()
    url = f"/api/customers/{buyer['id']}"
    report_url = f'/api/reports/{day.year}/{day.month}'
    assert client.request('DELETE', url + '/permanent', json={'confirm_name': buyer['name']}).status_code == 409
    assert client.delete(url).status_code == 204
    assert [row['id'] for row in client.get('/api/customers').json()] == [other['id']]
    assert client.get('/api/customers?inactive=true').json()[0]['id'] == buyer['id']
    report = client.get(report_url).json()
    assert float(report['total_amount']) == 220
    assert next(row for row in report['customers'] if row['customer_id'] == buyer['id'])['active'] is False
    assert client.request('DELETE', url + '/permanent', json={'confirm_name': 'wrong'}).status_code == 400
    assert client.delete(url + '/permanent').status_code == 422
    assert float(client.get(report_url).json()['total_amount']) == 220
    assert client.request('DELETE', url + '/permanent', json={'confirm_name': buyer['name']}).status_code == 204
    db_session.expire_all()
    assert db_session.get(Customer, buyer['id']) is None
    assert db_session.scalar(select(Attendance).where(Attendance.customer_id == buyer['id'])) is None
    assert db_session.get(AutomaticAttendanceCursor, buyer['id']) is None
    updated = client.get(report_url).json()
    assert float(updated['total_amount']) == 110
    assert len(updated['customers']) == 1
    assert updated['customers'][0]['customer_id'] == other['id']


def test_permanent_delete_requires_login(client):
    app.dependency_overrides.pop(require_manager)
    assert client.request('DELETE', '/api/customers/1/permanent', json={'confirm_name': 'Test'}).status_code == 401
    assert client.get('/api/customers?inactive=true').status_code == 401
    assert client.post('/api/customers/purge-inactive', json={'confirm': 'DELETE INACTIVE BUYERS', 'customer_ids': [1]}).status_code == 401


def test_bulk_delete_preserves_active_and_rejects_stale_list(client, db_session):
    buyers = []
    for index in range(3):
        buyer = client.post('/api/customers', json={'name': f'Buyer {index}', 'phone': f'123456789{index}', 'milk': 1, 'rate': 55}).json()
        buyers.append(buyer['id'])
        db_session.add(Attendance(customer_id=buyer['id'], day=date.today(), status='Present', milk=1, rate=55))
    db_session.commit()
    for buyer_id in buyers[:2]:
        assert client.delete(f'/api/customers/{buyer_id}').status_code == 204
    endpoint = '/api/customers/purge-inactive'
    body = {'confirm': 'DELETE INACTIVE BUYERS', 'customer_ids': buyers}
    assert client.post(endpoint, json=body).status_code == 409
    assert len(client.get('/api/customers?inactive=true').json()) == 2
    assert client.post(endpoint, json={**body, 'confirm': 'wrong'}).status_code == 422
    body['customer_ids'] = buyers[:2]
    assert client.post(endpoint, json=body).json() == {'deleted_count': 2}
    assert client.get('/api/customers?inactive=true').json() == []
    assert [row['id'] for row in client.get('/api/customers').json()] == buyers[2:]
    db_session.expire_all()
    assert len(db_session.scalars(select(Attendance)).all()) == 1
    assert len(db_session.scalars(select(AutomaticAttendanceCursor)).all()) == 1
    assert client.post(endpoint, json=body).status_code == 409
