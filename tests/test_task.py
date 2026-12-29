import uuid

import pytest
from sqlalchemy import select
from redis.exceptions import RedisError

from app.core import queue
from app.models.outbox import OutboxEvent
from conftest import TestSessionLocal


async def create_status_test_task(client, admin_token, assignee_email=None):
    headers = {"Authorization": f"Bearer {admin_token}"}
    workspace = await client.post(
        "/workspace/",
        json={"name": "Task status permissions"},
        headers=headers,
    )
    assert workspace.status_code == 201
    workspace_id = workspace.json()["id"]

    assigned_to_id = None
    if assignee_email:
        member = await client.post(
            f"/workspace/{workspace_id}/members",
            json={"email": assignee_email},
            headers=headers,
        )
        assert member.status_code == 201
        assigned_to_id = member.json()["id"]

    task = await client.post(
        f"/task/{workspace_id}/tasks",
        json={"assigned_to_id": assigned_to_id, "title": "Status permission task"},
        headers=headers,
    )
    assert task.status_code == 201
    return workspace_id, task.json()


async def create_unassigned_task(client, admin_token):
    headers = {"Authorization": f"Bearer {admin_token}"}
    workspace = await client.post(
        "/workspace/",
        json={"name": "Task assignment notifications"},
        headers=headers,
    )
    assert workspace.status_code == 201
    workspace_id = workspace.json()["id"]
    task = await client.post(
        f"/task/{workspace_id}/tasks",
        json={"assigned_to_id": None, "title": "Assignment notification task"},
        headers=headers,
    )
    assert task.status_code == 201
    return workspace_id, task.json()


async def create_deadline_test_task(client, admin_token, due_date=None):
    headers = {"Authorization": f"Bearer {admin_token}"}
    workspace = await client.post(
        "/workspace/",
        json={"name": "Task deadline support"},
        headers=headers,
    )
    assert workspace.status_code == 201
    workspace_id = workspace.json()["id"]
    task = await client.post(
        f"/task/{workspace_id}/tasks",
        json={"assigned_to_id": None, "title": "Deadline task", "due_date": due_date},
        headers=headers,
    )
    assert task.status_code == 201
    return workspace_id, task.json()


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
async def test_admin_can_change_status_of_another_members_task(
    client, register_admin_email, register_email
):
    workspace_id, task = await create_status_test_task(
        client, register_admin_email["token"], register_email["email"]
    )

    response = await client.patch(
        f"/task/{workspace_id}/tasks/{task['id']}/status",
        json={"status": "completed"},
        headers={"Authorization": f"Bearer {register_admin_email['token']}"},
    )

    assert response.status_code == 200
    assert response.json()["status"] == "completed"


@pytest.mark.asyncio
async def test_member_can_change_status_of_own_task(
    client, register_admin_email, register_email
):
    workspace_id, task = await create_status_test_task(
        client, register_admin_email["token"], register_email["email"]
    )

    response = await client.patch(
        f"/task/{workspace_id}/tasks/{task['id']}/status",
        json={"status": "in_progress"},
        headers={"Authorization": f"Bearer {register_email['token']}"},
    )

    assert response.status_code == 200
    assert response.json()["status"] == "in_progress"


@pytest.mark.asyncio
async def test_member_cannot_change_another_members_task_status(
    client, register_admin_email, register_email, register_2nd_email
):
    workspace_id, task = await create_status_test_task(
        client, register_admin_email["token"], register_2nd_email["email"]
    )
    headers = {"Authorization": f"Bearer {register_email['token']}"}
    member = await client.post(
        f"/workspace/{workspace_id}/members",
        json={"email": register_email["email"]},
        headers={"Authorization": f"Bearer {register_admin_email['token']}"},
    )
    assert member.status_code == 201

    response = await client.patch(
        f"/task/{workspace_id}/tasks/{task['id']}/status",
        json={"status": "completed"},
        headers=headers,
    )
    unchanged = await client.get(
        f"/task/{workspace_id}/tasks",
        headers=headers,
    )

    assert response.status_code == 403
    assert next(item for item in unchanged.json() if item["id"] == task["id"])["status"] == "todo"


@pytest.mark.asyncio
async def test_member_cannot_change_unassigned_task_status(
    client, register_admin_email, register_email
):
    workspace_id, task = await create_status_test_task(
        client, register_admin_email["token"]
    )
    headers = {"Authorization": f"Bearer {register_email['token']}"}
    member = await client.post(
        f"/workspace/{workspace_id}/members",
        json={"email": register_email["email"]},
        headers={"Authorization": f"Bearer {register_admin_email['token']}"},
    )
    assert member.status_code == 201

    response = await client.patch(
        f"/task/{workspace_id}/tasks/{task['id']}/status",
        json={"status": "completed"},
        headers=headers,
    )
    unchanged = await client.get(
        f"/task/{workspace_id}/tasks",
        headers=headers,
    )

    assert response.status_code == 403
    assert next(item for item in unchanged.json() if item["id"] == task["id"])["status"] == "todo"


@pytest.mark.asyncio
async def test_assigning_unassigned_task_notifies_new_assignee(
    client, register_admin_email, register_email
):
    admin_headers = {"Authorization": f"Bearer {register_admin_email['token']}"}
    member_headers = {"Authorization": f"Bearer {register_email['token']}"}
    workspace_id, task = await create_unassigned_task(
        client, register_admin_email["token"]
    )
    member = await client.post(
        f"/workspace/{workspace_id}/members",
        json={"email": register_email["email"]},
        headers=admin_headers,
    )
    assert member.status_code == 201

    updated = await client.put(
        f"/task/{workspace_id}/tasks/{task['id']}",
        json={
            "assigned_to_id": member.json()["id"],
            "title": task["title"],
        },
        headers=admin_headers,
    )
    assert updated.status_code == 200

    notifications = await client.get("/notification/", headers=member_headers)

    assert notifications.status_code == 200
    assert len(notifications.json()) == 1
    assert notifications.json()[0]["task_id"] == task["id"]
    assert notifications.json()[0]["is_read"] is False


@pytest.mark.asyncio
async def test_reassignment_notifies_only_new_assignee(
    client, register_admin_email, register_email, register_2nd_email
):
    admin_headers = {"Authorization": f"Bearer {register_admin_email['token']}"}
    first_member_headers = {"Authorization": f"Bearer {register_email['token']}"}
    new_member_headers = {"Authorization": f"Bearer {register_2nd_email['token']}"}
    workspace_id, task = await create_unassigned_task(
        client, register_admin_email["token"]
    )
    first_member = await client.post(
        f"/workspace/{workspace_id}/members",
        json={"email": register_email["email"]},
        headers=admin_headers,
    )
    new_member = await client.post(
        f"/workspace/{workspace_id}/members",
        json={"email": register_2nd_email["email"]},
        headers=admin_headers,
    )
    assert first_member.status_code == 201
    assert new_member.status_code == 201

    assigned = await client.put(
        f"/task/{workspace_id}/tasks/{task['id']}",
        json={"assigned_to_id": first_member.json()["id"], "title": task["title"]},
        headers=admin_headers,
    )
    assert assigned.status_code == 200
    reassigned = await client.put(
        f"/task/{workspace_id}/tasks/{task['id']}",
        json={"assigned_to_id": new_member.json()["id"], "title": task["title"]},
        headers=admin_headers,
    )
    assert reassigned.status_code == 200

    previous_assignee_notifications = await client.get(
        "/notification/", headers=first_member_headers
    )
    new_assignee_notifications = await client.get(
        "/notification/", headers=new_member_headers
    )

    assert len(previous_assignee_notifications.json()) == 1
    assert len(new_assignee_notifications.json()) == 1
    assert new_assignee_notifications.json()[0]["task_id"] == task["id"]
    assert new_assignee_notifications.json()[0]["is_read"] is False


@pytest.mark.asyncio
async def test_updating_task_without_changing_assignee_does_not_duplicate_notification(
    client, register_admin_email, register_email
):
    admin_headers = {"Authorization": f"Bearer {register_admin_email['token']}"}
    member_headers = {"Authorization": f"Bearer {register_email['token']}"}
    workspace_id, task = await create_unassigned_task(
        client, register_admin_email["token"]
    )
    member = await client.post(
        f"/workspace/{workspace_id}/members",
        json={"email": register_email["email"]},
        headers=admin_headers,
    )
    assert member.status_code == 201

    for title in (task["title"], "Updated task title"):
        response = await client.put(
            f"/task/{workspace_id}/tasks/{task['id']}",
            json={"assigned_to_id": member.json()["id"], "title": title},
            headers=admin_headers,
        )
        assert response.status_code == 200

    notifications = await client.get("/notification/", headers=member_headers)

    assert notifications.status_code == 200
    assert len(notifications.json()) == 1


@pytest.mark.asyncio
async def test_task_description_create_get_and_update(
    client, register_admin_email
):
    headers = {"Authorization": f"Bearer {register_admin_email['token']}"}
    workspace = await client.post(
        "/workspace/",
        json={"name": "Task descriptions"},
        headers=headers,
    )
    assert workspace.status_code == 201
    workspace_id = workspace.json()["id"]

    created = await client.post(
        f"/task/{workspace_id}/tasks",
        json={
            "assigned_to_id": None,
            "title": "Description task",
            "description": "Initial description",
        },
        headers=headers,
    )
    assert created.status_code == 201
    task_id = created.json()["id"]
    assert created.json()["description"] == "Initial description"

    listed = await client.get(f"/task/{workspace_id}/tasks", headers=headers)
    assert listed.status_code == 200
    assert next(item for item in listed.json() if item["id"] == task_id)["description"] == "Initial description"

    updated = await client.put(
        f"/task/{workspace_id}/tasks/{task_id}",
        json={
            "assigned_to_id": None,
            "title": "Description task",
            "description": "Updated description",
        },
        headers=headers,
    )
    assert updated.status_code == 200
    assert updated.json()["description"] == "Updated description"

    updated_without_description = await client.put(
        f"/task/{workspace_id}/tasks/{task_id}",
        json={"assigned_to_id": None, "title": "Updated title"},
        headers=headers,
    )
    assert updated_without_description.status_code == 200
    assert updated_without_description.json()["description"] == "Updated description"
    

@pytest.mark.asyncio
async def test_create_task_with_due_date_is_returned_in_task_list(
    client, register_admin_email
):
    workspace_id, task = await create_deadline_test_task(
        client, register_admin_email["token"], "2027-01-15"
    )
    assert task["due_date"] == "2027-01-15"

    response = await client.get(
        f"/task/{workspace_id}/tasks",
        headers={"Authorization": f"Bearer {register_admin_email['token']}"},
    )

    assert response.status_code == 200
    assert response.json()[0]["due_date"] == "2027-01-15"


@pytest.mark.asyncio
async def test_create_task_without_due_date_remains_valid(
    client, register_admin_email
):
    workspace_id, task = await create_deadline_test_task(
        client, register_admin_email["token"]
    )

    assert task["due_date"] is None

    response = await client.get(
        f"/task/{workspace_id}/tasks",
        headers={"Authorization": f"Bearer {register_admin_email['token']}"},
    )

    assert response.status_code == 200
    assert response.json()[0]["due_date"] is None


@pytest.mark.asyncio
async def test_update_task_can_set_due_date(client, register_admin_email):
    workspace_id, task = await create_deadline_test_task(
        client, register_admin_email["token"]
    )

    response = await client.put(
        f"/task/{workspace_id}/tasks/{task['id']}",
        json={
            "assigned_to_id": None,
            "title": task["title"],
            "due_date": "2027-02-20",
        },
        headers={"Authorization": f"Bearer {register_admin_email['token']}"},
    )

    assert response.status_code == 200
    assert response.json()["due_date"] == "2027-02-20"


@pytest.mark.asyncio
async def test_update_task_can_clear_due_date(client, register_admin_email):
    workspace_id, task = await create_deadline_test_task(
        client, register_admin_email["token"], "2027-03-10"
    )

    response = await client.put(
        f"/task/{workspace_id}/tasks/{task['id']}",
        json={
            "assigned_to_id": None,
            "title": task["title"],
            "due_date": None,
        },
        headers={"Authorization": f"Bearer {register_admin_email['token']}"},
    )

    assert response.status_code == 200
    assert response.json()["due_date"] is None


@pytest.mark.asyncio
async def test_update_task_preserves_due_date_when_field_is_omitted(
    client, register_admin_email
):
    workspace_id, task = await create_deadline_test_task(
        client, register_admin_email["token"], "2027-04-05"
    )

    response = await client.put(
        f"/task/{workspace_id}/tasks/{task['id']}",
        json={
            "assigned_to_id": None,
            "title": "Updated without a deadline field",
        },
        headers={"Authorization": f"Bearer {register_admin_email['token']}"},
    )

    assert response.status_code == 200
    assert response.json()["due_date"] == "2027-04-05"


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