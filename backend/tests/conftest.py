
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from fastapi.testclient import TestClient

from app.main import app
from app.models import Base
from app.api.management import session, require_manager


@pytest.fixture
def test_engine():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )

    Base.metadata.create_all(bind=engine)

    yield engine

    Base.metadata.drop_all(bind=engine)
    engine.dispose()


@pytest.fixture
def db_session(test_engine):
    TestingSessionLocal = sessionmaker(
        autocommit=False,
        autoflush=False,
        bind=test_engine,
    )

    db = TestingSessionLocal()

    yield db

    db.close()


@pytest.fixture
def client(test_engine, db_session):
    def override_session():
        yield db_session

    def override_manager():
        return None

    app.dependency_overrides[session] = override_session
    app.dependency_overrides[require_manager] = override_manager

    try:
        # Do not enter the TestClient context manager:
        # that would trigger the production application lifespan.
        with TestClient(app) as test_client:
            yield test_client
    finally:
        app.dependency_overrides.clear()



# import pytest
# from sqlalchemy import create_engine
# from sqlalchemy.orm import sessionmaker
# from sqlalchemy.pool import StaticPool
# from fastapi.testclient import TestClient

# from app.main import app
# from app.models import Base
# from app.database import get_engine
# from app.api.management import session, require_manager


# @pytest.fixture
# def test_engine():
#     engine = create_engine(
#         "sqlite://",
#         connect_args={"check_same_thread": False},
#         poolclass=StaticPool,
#     )

#     Base.metadata.create_all(bind=engine)

#     yield engine

#     Base.metadata.drop_all(bind=engine)
#     engine.dispose()


# @pytest.fixture
# def db_session(test_engine):
#     TestingSessionLocal = sessionmaker(
#         autocommit=False,
#         autoflush=False,
#         bind=test_engine,
#     )

#     db = TestingSessionLocal()

#     yield db

#     db.close()


# @pytest.fixture
# def client(test_engine, db_session):
#     def override_session():
#         yield db_session

#     def override_manager():
#         return None

#     app.dependency_overrides[session] = override_session
#     app.dependency_overrides[require_manager] = override_manager

#     with TestClient(app) as test_client:
#         yield test_client

#     app.dependency_overrides.clear()
