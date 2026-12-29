import pytest
from sqlalchemy import text

from app.core.redis import redis_client
from app.models.task import TaskStatus
from conftest import TestSessionLocal


@pytest.mark.asyncio
async def test_dashboard_summary_counts_accessible_workspace_data(
    client, register_admin_email, register_email, register_2nd_email, monkeypatch
):
    async def ignore_cache_invalidation(*args, **kwargs):
        return 0

    monkeypatch.setattr(redis_client, "delete", ignore_cache_invalidation)
    owner_headers = {"Authorization": f"Bearer {register_admin_email['token']}"}
    member_headers = {"Authorization": f"Bearer {register_email['token']}"}
    workspaces = []

    for name in ("Dashboard one", "Dashboard two"):
        response = await client.post(
            "/workspace/",
            json={"name": name},
            headers=owner_headers,
        )
        assert response.status_code == 201
        workspaces.append(response.json())

    for workspace in workspaces:
        invitation = await client.post(
            f"/workspace/{workspace['id']}/members",
            json={"email": register_email["email"]},
            headers=owner_headers,
        )
        assert invitation.status_code == 201

    other_invitation = await client.post(
        f"/workspace/{workspaces[0]['id']}/members",
        json={"email": register_2nd_email["email"]},
        headers=owner_headers,
    )
    assert other_invitation.status_code == 201

    owner = await client.get("/auth/me", headers=owner_headers)
    member = await client.get("/auth/me", headers=member_headers)
    assert owner.status_code == 200
    assert member.status_code == 200

    private_workspace = await client.post(
        "/workspace/",
        json={"name": "Another user's workspace"},
        headers=member_headers,
    )
    assert private_workspace.status_code == 201
    third_party = await client.get("/auth/me", headers=member_headers)
    assert third_party.status_code == 200

    async with TestSessionLocal() as db:
        enum_labels = await db.execute(
            text(
                "SELECT enumlabel FROM pg_enum "
                "WHERE enumtypid = 'taskstatus'::regtype"
            )
        )
        status_labels = {label.upper(): label for (label,) in enum_labels}
        owner_membership_rows = await db.execute(
            text(
                "SELECT workspace_id, id FROM memberships "
                "WHERE user_id = :user_id AND workspace_id IN (:first, :second)"
            ),
            {
                "user_id": owner.json()["id"],
                "first": workspaces[0]["id"],
                "second": workspaces[1]["id"],
            },
        )
        owner_membership_ids = dict(owner_membership_rows.all())
        other_membership_id = other_invitation.json()["id"]
        tasks = [
            (
                workspaces[0]["id"],
                owner.json()["id"],
                "Todo one assigned to current user",
                TaskStatus.TODO,
                owner_membership_ids[workspaces[0]["id"]],
            ),
            (
                workspaces[0]["id"],
                owner.json()["id"],
                "In progress assigned to another member",
                TaskStatus.IN_PROGRESS,
                other_membership_id,
            ),
            (
                workspaces[1]["id"],
                owner.json()["id"],
                "Todo unassigned",
                TaskStatus.TODO,
                None,
            ),
            (
                workspaces[1]["id"],
                owner.json()["id"],
                "Completed assigned in second workspace",
                TaskStatus.COMPLETED,
                owner_membership_ids[workspaces[1]["id"]],
            ),
            (
                private_workspace.json()["id"],
                third_party.json()["id"],
                "Private task",
                TaskStatus.COMPLETED,
                None,
            ),
        ]
        for workspace_id, created_by_id, title, task_status, assigned_to_id in tasks:
            await db.execute(
                text(
                    "INSERT INTO tasks "
                    "(workspace_id, created_by_id, title, status, assigned_to_id) "
                    "VALUES (:workspace_id, :created_by_id, :title, "
                    "CAST(:status AS taskstatus), :assigned_to_id)"
                ),
                {
                    "workspace_id": workspace_id,
                    "created_by_id": created_by_id,
                    "title": title,
                    "status": status_labels[task_status.name],
                    "assigned_to_id": assigned_to_id,
                },
            )
        await db.commit()

    response = await client.get("/dashboard/summary", headers=owner_headers)

    assert response.status_code == 200
    assert response.json() == {
        "total_workspaces": 2,
        "total_tasks": 4,
        "my_assigned_tasks": 2,
        "tasks_by_status": {
            "TODO": 2,
            "IN_PROGRESS": 1,
            "COMPLETED": 1,
        },
        "total_team_members": 3,
    }


@pytest.mark.asyncio
async def test_dashboard_summary_returns_zero_counts_for_empty_user(
    client, register_email
):
    response = await client.get(
        "/dashboard/summary",
        headers={"Authorization": f"Bearer {register_email['token']}"},
    )

    assert response.status_code == 200
    assert response.json() == {
        "total_workspaces": 0,
        "total_tasks": 0,
        "my_assigned_tasks": 0,
        "tasks_by_status": {
            "TODO": 0,
            "IN_PROGRESS": 0,
            "COMPLETED": 0,
        },
        "total_team_members": 0,
    }


@pytest.mark.asyncio
async def test_dashboard_summary_reports_zero_assigned_tasks_when_tasks_belong_to_others(
    client, register_admin_email, register_email, monkeypatch
):
    async def ignore_cache_invalidation(*args, **kwargs):
        return 0

    monkeypatch.setattr(redis_client, "delete", ignore_cache_invalidation)
    owner_headers = {"Authorization": f"Bearer {register_admin_email['token']}"}
    member_headers = {"Authorization": f"Bearer {register_email['token']}"}

    workspace = await client.post(
        "/workspace/",
        json={"name": "No personal assignments"},
        headers=owner_headers,
    )
    assert workspace.status_code == 201
    workspace_id = workspace.json()["id"]

    member_invitation = await client.post(
        f"/workspace/{workspace_id}/members",
        json={"email": register_email["email"]},
        headers=owner_headers,
    )
    assert member_invitation.status_code == 201

    task = await client.post(
        f"/task/{workspace_id}/tasks",
        json={"assigned_to_id": None, "title": "Unassigned task"},
        headers=owner_headers,
    )
    assert task.status_code == 201

    other_task = await client.post(
        f"/task/{workspace_id}/tasks",
        json={
            "assigned_to_id": member_invitation.json()["id"],
            "title": "Another member's task",
        },
        headers=owner_headers,
    )
    assert other_task.status_code == 201

    response = await client.get("/dashboard/summary", headers=owner_headers)

    assert response.status_code == 200
    assert response.json()["my_assigned_tasks"] == 0


@pytest.mark.asyncio
async def test_dashboard_summary_requires_authentication(client):
    response = await client.get("/dashboard/summary")

    assert response.status_code == 401
