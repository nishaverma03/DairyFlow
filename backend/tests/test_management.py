
def test_list_customers_empty(client):
    response = client.get("/api/customers")

    assert response.status_code == 200
    assert response.json() == []


def test_create_customer(client):
    customer_data = {
        "name": "Rahul Kumar",
        "phone": "9876543210",
        "milk": "2.500",
        "rate": 60.0
    }

    response = client.post(
        "/api/customers",
        json=customer_data
    )

    assert response.status_code == 201
    assert response.json()["name"] == "Rahul Kumar"
    assert response.json()["phone"] == "9876543210"


def test_create_customer_invalid_phone(client):
    customer_data = {
        "name": "Rahul Kumar",
        "phone": "12345",
        "milk": "2.500",
        "rate": 60.0
    }

    response = client.post(
        "/api/customers",
        json=customer_data
    )

    assert response.status_code == 422


def test_get_nonexistent_customer(client):
    response = client.get("/api/customers/999")

    assert response.status_code == 404


def test_create_customer_duplicate_phone(client):
    customer_data = {
        "name": "Rahul Kumar",
        "phone": "9876543210",
        "milk": "2.500",
        "rate": 60.0
    }

    first_response = client.post(
        "/api/customers",
        json=customer_data
    )

    second_response = client.post(
        "/api/customers",
        json={
            **customer_data,
            "name": "Amit Kumar"
        }
    )

    assert first_response.status_code == 201
    assert second_response.status_code == 409


def test_read_existing_customer(client):
    customer_data = {
        "name": "Rahul Kumar",
        "phone": "9876543210",
        "milk": "2.500",
        "rate": 60.0
    }

    created = client.post(
        "/api/customers",
        json=customer_data
    )

    customer_id = created.json()["id"]

    response = client.get(
        f"/api/customers/{customer_id}"
    )

    assert response.status_code == 200
    assert response.json()["name"] == "Rahul Kumar"


def test_update_customer(client):
    customer_data = {
        "name": "Rahul Kumar",
        "phone": "9876543210",
        "milk": "2.500",
        "rate": 60.0
    }

    created = client.post(
        "/api/customers",
        json=customer_data
    )

    customer_id = created.json()["id"]

    updated_data = {
        "name": "Rahul Updated",
        "phone": "9876543210",
        "milk": "3.000",
        "rate": "65.00"
    }

    response = client.put(
        f"/api/customers/{customer_id}",
        json=updated_data
    )

    assert response.status_code == 200
    assert response.json()["name"] == "Rahul Updated"
    assert response.json()["milk"] == "3.000"


def test_archive_customer(client):
    customer_data = {
        "name": "Rahul Kumar",
        "phone": "9876543210",
        "milk": "2.500",
        "rate": 60.0
    }

    created = client.post(
        "/api/customers",
        json=customer_data
    )

    customer_id = created.json()["id"]

    response = client.delete(
        f"/api/customers/{customer_id}"
    )

    assert response.status_code == 204

    archived_customer = client.get(
        f"/api/customers/{customer_id}"
    )

    assert archived_customer.status_code == 404


# MILK RATE TESTING

def test_get_default_milk_rate(client):
    response = client.get("/api/rates/2026-12-04")

    assert response.status_code == 200
    assert response.json()["rate"] == 60.0


def test_save_milk_rate(client):
    response = client.put(
        "/api/rates/2026-12-04",
        json={"rate": "65.00"}
    )

    assert response.status_code == 200
    assert response.json()["rate"] == 65.0


def test_get_saved_milk_rate(client):
    client.put(
        "/api/rates/2026-12-04",
        json={"rate": "65.00"}
    )

    response = client.get("/api/rates/2026-12-04")

    assert response.status_code == 200
    assert response.json()["rate"] == 65.0


def test_mark_attendance_present(client):
    customer_data = {
        "name": "Rahul Kumar",
        "phone": "9876543210",
        "milk": "2.500",
        "rate": "60.00"
    }

    created = client.post(
        "/api/customers",
        json=customer_data
    )

    customer_id = created.json()["id"]

    response = client.put(
        f"/api/customers/{customer_id}/attendance/2026-12-04",
        json={"status": "Present"}
    )

    assert response.status_code == 200
    assert response.json()["customer_id"] == customer_id
    assert response.json()["status"] == "Present"


def test_mark_attendance_present(client):
    customer_data = {
        "name": "Rahul Kumar",
        "phone": "9876543210",
        "milk": "2.500",
        "rate": "60.00"
    }

    created = client.post(
        "/api/customers",
        json=customer_data
    )

    customer_id = created.json()["id"]

    response = client.put(
        f"/api/customers/{customer_id}/attendance/2026-12-04",
        json={"status": "Present"}
    )

    assert response.status_code == 200
    assert response.json()["customer_id"] == customer_id
    assert response.json()["status"] == "Present"