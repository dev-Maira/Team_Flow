import pytest


@pytest.mark.asyncio
async def test_workspace(client, register_admin_email):

    response = await client.post(
        "/workspace/",
        json={"name": "Test WorkSpace_1"},
        headers={"Authorization": f"Bearer {register_admin_email['token']}"},
    )

    assert response.status_code == 201


@pytest.mark.asyncio
async def test_add_member(client, register_admin_email, register_email):
    response = await client.post(
        "/workspace/",
        json={"name": "Test WorkSpace_1"},
        headers={"Authorization": f"Bearer {register_admin_email['token']}"},
    )

    assert response.status_code == 201
    workspace_id = response.json()["id"]

    response = await client.post(
        f"/workspace/{workspace_id}/members",
        json={"email": register_email["email"]},
        headers={"Authorization": f"Bearer {register_admin_email['token']}"},
    )

    assert response.status_code == 201


@pytest.mark.asyncio
async def test_get_member(client, register_admin_email, register_email):
    response = await client.post(
        "/workspace/",
        json={"name": "Test WorkSpace_1"},
        headers={"Authorization": f"Bearer {register_admin_email['token']}"},
    )

    assert response.status_code == 201
    workspace_id = response.json()["id"]

    response = await client.post(
        f"/workspace/{workspace_id}/members",
        json={"email": register_email["email"]},
        headers={"Authorization": f"Bearer {register_admin_email['token']}"},
    )

    assert response.status_code == 201

    response = await client.get(
        f"/workspace/{workspace_id}/members",
        headers={"Authorization": f"Bearer {register_admin_email['token']}"},
    )
    assert response.status_code == 200

    members = response.json()

    assert any(member["email"] == register_email["email"] for member in members)


@pytest.mark.asyncio
async def test_add_duplicate_member(client, register_admin_email, register_email):
    response = await client.post(
        "/workspace/",
        json={"name": "Test Workspace"},
        headers={"Authorization": f"Bearer {register_admin_email['token']}"},
    )

    assert response.status_code == 201
    workspace_id = response.json()["id"]

    response = await client.post(
        f"/workspace/{workspace_id}/members",
        json={"email": register_email["email"]},
        headers={"Authorization": f"Bearer {register_admin_email['token']}"},
    )

    assert response.status_code == 201

    response = await client.post(
        f"/workspace/{workspace_id}/members",
        json={"email": register_email["email"]},
        headers={"Authorization": f"Bearer {register_admin_email['token']}"},
    )

    assert response.status_code == 409
    assert response.json()["detail"] == "Member already exist!"


@pytest.mark.asyncio
async def test_add_by_regular_member(
    client, register_admin_email, register_email, register_2nd_email
):
    response = await client.post(
        "/workspace/",
        json={"name": "Test Workspace"},
        headers={"Authorization": f"Bearer {register_admin_email['token']}"},
    )

    assert response.status_code == 201
    workspace_id = response.json()["id"]

    response = await client.post(
        f"/workspace/{workspace_id}/members",
        json={"email": register_email["email"]},
        headers={"Authorization": f"Bearer {register_admin_email['token']}"},
    )

    assert response.status_code == 201

    response = await client.post(
        f"/workspace/{workspace_id}/members",
        json={"email": register_email["email"]},
        headers={"Authorization": f"Bearer {register_2nd_email['token']}"},
    )

    assert response.status_code == 403


@pytest.mark.asyncio
async def test_remove_member(client, register_admin_email, register_email):
    response = await client.post(
        "/workspace/",
        json={"name": "Test Workspace"},
        headers={"Authorization": f"Bearer {register_admin_email['token']}"},
    )

    assert response.status_code == 201
    workspace_id = response.json()["id"]

    response = await client.post(
        f"/workspace/{workspace_id}/members",
        json={"email": register_email["email"]},
        headers={"Authorization": f"Bearer {register_admin_email['token']}"},
    )
    assert response.status_code == 201
    user_id = response.json()["user_id"]

    response = await client.delete(
        f"/workspace/{workspace_id}/members/{user_id}",
        headers={"Authorization": f"Bearer {register_admin_email['token']}"},
    )
    assert response.status_code == 200


@pytest.mark.asyncio
async def test_unauthorized_get_member(client, register_admin_email, register_email):
    response = await client.post(
        "/workspace/",
        json={"name": "Test Workspace"},
        headers={"Authorization": f"Bearer {register_admin_email['token']}"},
    )
    assert response.status_code == 201
    workspace_id = response.json()["id"]

    response = await client.get(
        f"/workspace/{workspace_id}/members",
        headers={"Authorization": f"Bearer {register_email['token']}"},
    )
    assert response.status_code == 403


@pytest.mark.asyncio
async def test_members_after_removal(client, register_admin_email, register_email):
    response = await client.post(
        "/workspace/",
        json={"name": "Test Workspace"},
        headers={"Authorization": f"Bearer {register_admin_email['token']}"},
    )

    assert response.status_code == 201
    workspace_id = response.json()["id"]

    response = await client.post(
        f"/workspace/{workspace_id}/members",
        json={"email": register_email["email"]},
        headers={"Authorization": f"Bearer {register_admin_email['token']}"},
    )
    assert response.status_code == 201
    user_id = response.json()["user_id"]

    response = await client.delete(
        f"/workspace/{workspace_id}/members/{user_id}",
        headers={"Authorization": f"Bearer {register_admin_email['token']}"},
    )
    assert response.status_code == 200
    
    response = await client.get(
        f"/workspace/{workspace_id}/members",
        headers={"Authorization": f"Bearer {register_email['token']}"},
    )
    assert response.status_code == 403

@pytest.mark.asyncio
async def test_remove_workspace(client, register_admin_email):
    response = await client.post(
        "/workspace/",
        json={"name": "Test Workspace"},
        headers={"Authorization": f"Bearer {register_admin_email['token']}"},
    )

    assert response.status_code == 201
    workspace_id = response.json()["id"]

    response = await client.delete(
        f"/workspace/{workspace_id}",
        headers={"Authorization": f"Bearer {register_admin_email['token']}"},
    )

    assert response.status_code == 200

    response = await client.get(
        f"/workspace/{workspace_id}/members",
        headers={"Authorization": f"Bearer {register_admin_email['token']}"},
    )

    assert response.status_code == 404