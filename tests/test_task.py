import uuid

import pytest
from sqlalchemy import select
from redis.exceptions import RedisError

from app.core import queue
from app.models.outbox import OutboxEvent
from conftest import TestSessionLocal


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


@pytest.mark.asyncio
async def test_task_creation_survives_queue_failure_and_keeps_outbox(
    client, register_admin_email, register_email, monkeypatch
):
    task_title = f"Durable task {uuid.uuid4().hex}"
    workspace = await client.post(
        "/workspace/",
        json={"name": "Queue outage workspace"},
        headers={"Authorization": f"Bearer {register_admin_email['token']}"},
    )
    assert workspace.status_code == 201
    workspace_id = workspace.json()["id"]

    member = await client.post(
        f"/workspace/{workspace_id}/members",
        json={"email": register_email["email"]},
        headers={"Authorization": f"Bearer {register_admin_email['token']}"},
    )
    assert member.status_code == 201

    class FailingRedisPool:
        async def enqueue_job(self, *args, **kwargs):
            raise RedisError("Redis unavailable")

    monkeypatch.setattr(queue, "redis_pool", FailingRedisPool())

    response = await client.post(
        f"/task/{workspace_id}/tasks",
        json={"assigned_to_id": member.json()["id"], "title": task_title},
        headers={"Authorization": f"Bearer {register_admin_email['token']}"},
    )

    assert response.status_code == 201

    async with TestSessionLocal() as db:
        result = await db.execute(select(OutboxEvent))
        outbox_events = result.scalars().all()

    email_events = [
        event
        for event in outbox_events
        if event.kind == "assignment_email"
        and event.payload.get("task_title") == task_title
    ]
    assert len(email_events) == 1


@pytest.mark.asyncio
async def test_removed_member_cannot_access_workspace_tasks(
    client, register_admin_email, register_email
):
    admin_headers = {"Authorization": f"Bearer {register_admin_email['token']}"}
    member_headers = {"Authorization": f"Bearer {register_email['token']}"}
    workspace = await client.post(
        "/workspace/",
        json={"name": "Removed member task access"},
        headers=admin_headers,
    )
    assert workspace.status_code == 201
    workspace_id = workspace.json()["id"]

    member = await client.post(
        f"/workspace/{workspace_id}/members",
        json={"email": register_email["email"]},
        headers=admin_headers,
    )
    assert member.status_code == 201

    task = await client.post(
        f"/task/{workspace_id}/tasks",
        json={"assigned_to_id": None, "title": "Member access task"},
        headers=admin_headers,
    )
    assert task.status_code == 201

    removed = await client.delete(
        f"/workspace/{workspace_id}/members/{member.json()['user_id']}",
        headers=admin_headers,
    )
    assert removed.status_code == 200

    listed = await client.get(
        f"/task/{workspace_id}/tasks",
        headers=member_headers,
    )
    status_update = await client.patch(
        f"/task/{workspace_id}/tasks/{task.json()['id']}/status",
        json={"status": "completed"},
        headers=member_headers,
    )

    assert listed.status_code == 403
    assert status_update.status_code == 403


@pytest.mark.asyncio
async def test_task_assignment_rejects_membership_from_another_workspace(
    client, register_admin_email, register_email
):
    admin_headers = {"Authorization": f"Bearer {register_admin_email['token']}"}
    member_headers = {"Authorization": f"Bearer {register_email['token']}"}

    first_workspace = await client.post(
        "/workspace/",
        json={"name": "First assignment workspace"},
        headers=admin_headers,
    )
    second_workspace = await client.post(
        "/workspace/",
        json={"name": "Second assignment workspace"},
        headers=member_headers,
    )
    assert first_workspace.status_code == 201
    assert second_workspace.status_code == 201

    foreign_membership = await client.post(
        f"/workspace/{second_workspace.json()['id']}/members",
        json={"email": register_admin_email["email"]},
        headers=member_headers,
    )
    assert foreign_membership.status_code == 201

    response = await client.post(
        f"/task/{first_workspace.json()['id']}/tasks",
        json={
            "assigned_to_id": foreign_membership.json()["id"],
            "title": "Foreign membership assignment",
        },
        headers=admin_headers,
    )

    assert response.status_code == 404