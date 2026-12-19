import pytest
import uuid
from httpx import AsyncClient


def generate_email():
    return f"test_{uuid.uuid4().hex}@example.com"


@pytest.mark.asyncio
async def test_auth(client: AsyncClient):

    response = await client.post(
        "/auth/register",
        json={
            "name": "Test User",
            "email": generate_email(),
            "password": "TestPass123",
        },
    )

    assert response.status_code == 201


@pytest.mark.asyncio
async def test_duplicate_email(client: AsyncClient):

    email = generate_email()

    response = await client.post(
        "/auth/register",
        json={"name": "Test User", "email": email, "password": "TestPass123"},
    )

    assert response.status_code == 201

    response = await client.post(
        "/auth/register",
        json={"name": "Test User", "email": email, "password": "TestPass123"},
    )

    assert response.status_code == 400


@pytest.mark.asyncio
async def test_login(client: AsyncClient):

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


@pytest.mark.asyncio
async def test_login_wrong_pwd(client: AsyncClient):
    email = generate_email()

    response = await client.post(
        "/auth/register",
        json={"name": "Test User", "email": email, "password": "TestPass123"},
    )

    assert response.status_code == 201

    response = await client.post(
        "/auth/login", data={"username": email, "password": "TestPass"}
    )

    assert response.status_code == 401
