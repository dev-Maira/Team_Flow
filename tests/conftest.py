import pytest_asyncio
from httpx import AsyncClient, ASGITransport
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
from sqlalchemy.engine import make_url
from app.core.config import settings
import uuid
from app.core.redis import close_redis


def generate_email():
    return f"test_{uuid.uuid4().hex}@example.com"


TEST_DATABASE_NAME = "team_test"
test_database_url = make_url(settings.DATABASE_URL).set(database=TEST_DATABASE_NAME)
if test_database_url.database != TEST_DATABASE_NAME:
    raise RuntimeError("Pytest must use the dedicated team_test database")

TEST_DATABASE_URL = test_database_url.render_as_string(hide_password=False)
settings.DATABASE_URL = TEST_DATABASE_URL

from app.main import app
from app.db.base import Base
from app.db.session import engine as app_engine, get_db

if app_engine.url.database != TEST_DATABASE_NAME:
    raise RuntimeError("The application test engine must use the team_test database")

test_engine = create_async_engine(TEST_DATABASE_URL, echo=False, pool_pre_ping=True)

TestSessionLocal = async_sessionmaker(
    bind=test_engine, class_=AsyncSession, expire_on_commit=False
)


@pytest_asyncio.fixture
async def client():
    if test_engine.url.database != TEST_DATABASE_NAME:
        raise RuntimeError("Refusing to use a database other than team_test")

    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async def override_get_db():
        async with TestSessionLocal() as session:
            yield session

    app.dependency_overrides[get_db] = override_get_db

    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://test"
    ) as test_client:
        yield test_client

    app.dependency_overrides.clear()

    await close_redis()
    await test_engine.dispose()


@pytest_asyncio.fixture
async def register_email(client):
    email = generate_email()

    response = await client.post(
        "/auth/register",
        json={"name": "Test User", "email": email, "password": "TestPass123"},
    )
    assert response.status_code == 201

    response = await client.post(
        "/auth/login", data={"username": email, "password": "TestPass123"}
    )

    assert response.status_code == 200
    assert "access_token" in response.json()
    access_token = response.json()["access_token"]

    return {"email": email, "token": access_token}


@pytest_asyncio.fixture
async def register_admin_email(client):
    email = generate_email()

    response = await client.post(
        "/auth/register",
        json={"name": "Test User", "email": email, "password": "TestPass123"},
    )
    assert response.status_code == 201

    response = await client.post(
        "/auth/login", data={"username": email, "password": "TestPass123"}
    )

    assert response.status_code == 200
    assert "access_token" in response.json()
    access_token = response.json()["access_token"]

    return {"email": email, "token": access_token}


@pytest_asyncio.fixture
async def register_2nd_email(client):
    email = generate_email()

    response = await client.post(
        "/auth/register",
        json={"name": "Test User2", "email": email, "password": "TestPass123"},
    )
    assert response.status_code == 201

    response = await client.post(
        "/auth/login", data={"username": email, "password": "TestPass123"}
    )

    assert response.status_code == 200
    assert "access_token" in response.json()
    access_token = response.json()["access_token"]

    return {"email": email, "token": access_token}
