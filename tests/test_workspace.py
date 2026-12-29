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
async def test_removed_member_can_be_reinvited_without_duplicate(
    client, register_admin_email, register_email
):
    workspace = await client.post(
        "/workspace/",
        json={"name": "Reinvite workspace"},
        headers={"Authorization": f"Bearer {register_admin_email['token']}"},
    )
    assert workspace.status_code == 201
    workspace_id = workspace.json()["id"]
    admin_headers = {"Authorization": f"Bearer {register_admin_email['token']}"}

    original = await client.post(
        f"/workspace/{workspace_id}/members",
        json={"email": register_email["email"]},
        headers=admin_headers,
    )
    assert original.status_code == 201

    removed = await client.delete(
        f"/workspace/{workspace_id}/members/{original.json()['user_id']}",
        headers=admin_headers,
    )
    assert removed.status_code == 200

    reinvited = await client.post(
        f"/workspace/{workspace_id}/members",
        json={"email": register_email["email"]},
        headers=admin_headers,
    )
    assert reinvited.status_code == 201
    assert reinvited.json()["id"] == original.json()["id"]
    assert reinvited.json()["status"] == "active"
    assert reinvited.json()["role"] == "member"

    members = await client.get(
        f"/workspace/{workspace_id}/members",
        headers=admin_headers,
    )
    assert members.status_code == 200
    assert sum(member["email"] == register_email["email"] for member in members.json()) == 1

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


@pytest.mark.asyncio
async def test_list_workspaces_returns_all_active_user_workspaces(
    client, register_admin_email
):
    headers = {"Authorization": f"Bearer {register_admin_email['token']}"}
    created = []

    for name in ("First workspace", "Second workspace"):
        response = await client.post(
            "/workspace/",
            json={"name": name},
            headers=headers,
        )
        assert response.status_code == 201
        created.append(response.json())

    response = await client.get("/workspace/", headers=headers)

    assert response.status_code == 200
    workspaces = response.json()
    assert {workspace["id"] for workspace in workspaces} == {
        workspace["id"] for workspace in created
    }
    assert {workspace["name"] for workspace in workspaces} == {
        "First workspace",
        "Second workspace",
    }
    assert all(
        set(workspace) == {"id", "name", "created_at"}
        and workspace["created_at"]
        for workspace in workspaces
    )


@pytest.mark.asyncio
async def test_list_workspaces_excludes_private_workspaces_and_removed_members(
    client, register_admin_email, register_email, monkeypatch
):
    from app.core.redis import redis_client

    async def ignore_cache_invalidation(*args, **kwargs):
        return 0

    monkeypatch.setattr(redis_client, "delete", ignore_cache_invalidation)
    owner_headers = {"Authorization": f"Bearer {register_admin_email['token']}"}
    member_headers = {"Authorization": f"Bearer {register_email['token']}"}
    private_workspace = await client.post(
        "/workspace/",
        json={"name": "Private workspace"},
        headers=owner_headers,
    )
    shared_workspace = await client.post(
        "/workspace/",
        json={"name": "Shared workspace"},
        headers=owner_headers,
    )
    assert private_workspace.status_code == 201
    assert shared_workspace.status_code == 201
    workspace_id = shared_workspace.json()["id"]

    invitation = await client.post(
        f"/workspace/{workspace_id}/members",
        json={"email": register_email["email"]},
        headers=owner_headers,
    )
    assert invitation.status_code == 201

    response = await client.get("/workspace/", headers=member_headers)

    assert response.status_code == 200
    assert [workspace["id"] for workspace in response.json()] == [workspace_id]

    removed = await client.delete(
        f"/workspace/{workspace_id}/members/{invitation.json()['user_id']}",
        headers=owner_headers,
    )
    assert removed.status_code == 200

    response = await client.get("/workspace/", headers=member_headers)

    assert response.status_code == 200
    assert response.json() == []


@pytest.mark.asyncio
async def test_list_workspaces_is_empty_for_user_without_workspaces(
    client, register_email
):
    response = await client.get(
        "/workspace/",
        headers={"Authorization": f"Bearer {register_email['token']}"},
    )

    assert response.status_code == 200
    assert response.json() == []


@pytest.mark.asyncio
async def test_list_workspaces_requires_authentication(client):
    response = await client.get("/workspace/")

    assert response.status_code == 401