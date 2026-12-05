
from fastapi.testclient import TestClient

from app.main import app


client = TestClient(app)


def test_root_endpoint():
    response = client.get("/")

    assert response.status_code == 200

    assert response.json() == {
        "message": "Welcome to DairyFlow API",
        "status": "running",
    }


def test_health_endpoint():
    response = client.get("/health")

    assert response.status_code == 200

    assert response.json() == {
        "status": "healthy",
        "application": "DairyFlow",
    }



def test_unknown_endpoint():
    response = client.get("/unknown-page")

    assert response.status_code == 404


def test_root_endpoint_wrong_method():
    response = client.post("/")

    assert response.status_code == 405


def test_health_endpoint_response_type():
    response = client.get("/health")

    assert response.headers["content-type"].startswith("application/json")
