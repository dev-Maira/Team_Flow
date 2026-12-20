import pytest
from app.core import queue


class FakeRedisPool:
    async def enqueue_job(self, *args, **kwargs):
        return None


@pytest.fixture(autouse=True)
def mock_redis_queue(monkeypatch):
    monkeypatch.setattr(queue, "redis_pool", FakeRedisPool())


@pytest.mark.asyncio
async def test_create_task(client, register_admin_email,register_email):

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
    
    task = await client.post(
        f"/task/{workspace_id}/tasks",
        json={"assigned_to_id": None,
              "title":"This is new task"},
        headers={"Authorization": f"Bearer {register_admin_email['token']}"}
    )
    assert task.status_code == 201
        
    
@pytest.mark.asyncio
async def test_create_task_as_member(client, register_admin_email,register_email):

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
    
    task = await client.post(
        f"/task/{workspace_id}/tasks",
        json={"assigned_to_id": None,
              "title":"This is new task"},
        headers={"Authorization": f"Bearer {register_email['token']}"}
    )
    assert task.status_code == 403
        
    
@pytest.mark.asyncio
async def test_assign_task(client, register_admin_email,register_email):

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
    
    task = await client.post(
        f"/task/{workspace_id}/tasks",
        json={"assigned_to_id": response.json()["id"],
              "title":"This is new task"},
        headers={"Authorization": f"Bearer {register_admin_email['token']}"}
    )
    assert task.status_code == 201
        
@pytest.mark.asyncio
async def test_get_task(client, register_admin_email,register_email):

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
    
    task = await client.post(
        f"/task/{workspace_id}/tasks",
        json={"assigned_to_id": response.json()["id"],
              "title":"This is new task"},
        headers={"Authorization": f"Bearer {register_admin_email['token']}"}
    )
    assert task.status_code == 201
        
    get = await client.get(
            f"/task/{workspace_id}/tasks",
            headers={"Authorization": f"Bearer {register_admin_email['token']}"}
        )
    assert get.status_code == 200
        
@pytest.mark.asyncio
async def test_member_get_task(client, register_admin_email,register_email):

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
    
    task = await client.post(
        f"/task/{workspace_id}/tasks",
        json={"assigned_to_id": response.json()["id"],
              "title":"This is new task"},
        headers={"Authorization": f"Bearer {register_admin_email['token']}"}
    )
    assert task.status_code == 201
        
    get = await client.get(
            f"/task/{workspace_id}/tasks",
            headers={"Authorization": f"Bearer {register_email['token']}"}
        )
    assert get.status_code == 200

@pytest.mark.asyncio
async def test_update_task(client, register_admin_email,register_email):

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
    
    task = await client.post(
        f"/task/{workspace_id}/tasks",
        json={"assigned_to_id": None,
              "title":"This is new task"},
        headers={"Authorization": f"Bearer {register_admin_email['token']}"}
    )
    assert task.status_code == 201
    task_id = task.json()["id"]
        
    update = await client.put(
        f"/task/{workspace_id}/tasks/{task_id}",
        json={"assigned_to_id": None,
              "title":"This is update task"},
        headers={"Authorization": f"Bearer {register_admin_email['token']}"}
    )
    assert update.status_code == 200

@pytest.mark.asyncio
async def test_member_update_task(client, register_admin_email,register_email):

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
    
    task = await client.post(
        f"/task/{workspace_id}/tasks",
        json={"assigned_to_id": None,
              "title":"This is new task"},
        headers={"Authorization": f"Bearer {register_admin_email['token']}"}
    )
    assert task.status_code == 201
    task_id = task.json()["id"]
        
    update = await client.put(
        f"/task/{workspace_id}/tasks/{task_id}",
        json={"assigned_to_id": None,
              "title":"This is update task"},
        headers={"Authorization": f"Bearer {register_email['token']}"}
    )
    assert update.status_code == 403
    
@pytest.mark.asyncio
async def test_update_status(client, register_admin_email,register_email):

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
    
    task = await client.post(
        f"/task/{workspace_id}/tasks",
        json={"assigned_to_id": response.json()["id"],
              "title":"This is new task"},
        headers={"Authorization": f"Bearer {register_admin_email['token']}"}
    )
    assert task.status_code == 201
    task_id = task.json()["id"]
        
    update = await client.patch(
        f"/task/{workspace_id}/tasks/{task_id}/status",
        json={"status":"completed"},
        headers={"Authorization": f"Bearer {register_email['token']}"}
    )
    assert update.status_code == 200
    
@pytest.mark.asyncio
async def test_delete_task(client, register_admin_email,register_email):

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
    
    task = await client.post(
        f"/task/{workspace_id}/tasks",
        json={"assigned_to_id": response.json()["id"],
              "title":"This is new task"},
        headers={"Authorization": f"Bearer {register_admin_email['token']}"}
    )
    assert task.status_code == 201
    task_id = task.json()["id"]
  
    delete = await client.delete(
        f"/task/{workspace_id}/tasks/{task_id}",
        headers={"Authorization": f"Bearer {register_admin_email['token']}"}
        
    )                  
    assert delete.status_code == 204
    
@pytest.mark.asyncio
async def test_get_another_workspace_task(client, register_admin_email, register_email):

    response = await client.post(
        "/workspace/",
        json={"name": "Workspace A"},
        headers={"Authorization": f"Bearer {register_admin_email['token']}"},
    )

    assert response.status_code == 201
    workspace_id = response.json()["id"]

    task = await client.post(
        f"/task/{workspace_id}/tasks",
        json={
            "assigned_to_id": None,
            "title": "Task in Workspace A"
        },
        headers={"Authorization": f"Bearer {register_admin_email['token']}"},
    )

    assert task.status_code == 201

    second_workspace = await client.post(
        "/workspace/",
        json={"name": "Workspace B"},
        headers={"Authorization": f"Bearer {register_email['token']}"},
    )

    assert second_workspace.status_code == 201

    get = await client.get(
        f"/task/{workspace_id}/tasks",
        headers={"Authorization": f"Bearer {register_email['token']}"},
    )

    assert get.status_code == 403