import pytest_asyncio
from httpx import AsyncClient, ASGITransport
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
from app.main import app
from app.db.base import Base
from app.db.session import get_db
from app.core.config import settings
import uuid
from app.core.redis import close_redis


def generate_email():
    return f"test_{uuid.uuid4().hex}@example.com"


TEST_DATABASE_URL = settings.DATABASE_URL.replace("/team", "/team_test")

test_engine = create_async_engine(TEST_DATABASE_URL, echo=False, pool_pre_ping=True)

TestSessionLocal = async_sessionmaker(
    bind=test_engine, class_=AsyncSession, expire_on_commit=False
)


@pytest_asyncio.fixture
async def client():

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
