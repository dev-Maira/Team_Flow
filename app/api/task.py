from fastapi import APIRouter, Depends, HTTPException, status, BackgroundTasks
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import aliased

from app.db.session import get_db
from app.models.workspace import WorkSpace
from app.models.membership import MemberShip, UserRole, Status
from app.api.deps import get_current_user
from app.models.user import User
from app.schemas.task import TaskCreate, TaskResponse, TaskStatusUpdate
from app.models.task import Task, TaskStatus
from app.models.notification import Notification
from sqlalchemy import and_
from sqlalchemy import text
from app.core import queue
from app.models.webhook import Webhook
from app.models.outbox import OutboxEvent
router = APIRouter()


@router.post(
    "/{workspace_id}/tasks",
    response_model=TaskResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_task(
    workspace_id: int,
    task_data: TaskCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(WorkSpace).where(WorkSpace.id == workspace_id))
    workspace = result.scalar_one_or_none()

    if not workspace:
        raise HTTPException(status_code=404, detail="Workspace not found")

    result = await db.execute(
        select(MemberShip).where(
            MemberShip.user_id == current_user.id,
            MemberShip.workspace_id == workspace_id,
            MemberShip.role == UserRole.ADMIN,
            MemberShip.status == Status.ACTIVE,
        )
    )
    admin = result.scalar_one_or_none()

    if not admin:
        raise HTTPException(status_code=403, detail="Not admin")

    
    member = None
    membership = None

    if task_data.assigned_to_id is not None:
        result = await db.execute(
            select(MemberShip).where(
                MemberShip.id == task_data.assigned_to_id,
                MemberShip.workspace_id == workspace_id,
                MemberShip.status == Status.ACTIVE,
            )
        )
        membership = result.scalar_one_or_none()

        if not membership:
            raise HTTPException(status_code=404, detail="Member not found")

        result = await db.execute(
            select(User).where(User.id == membership.user_id)
        )
        member = result.scalar_one_or_none()

    task = Task(
        title=task_data.title,
        description=task_data.description,
        due_date=task_data.due_date,
        assigned_to_id=task_data.assigned_to_id,
        status=TaskStatus.TODO,
        created_by_id=current_user.id,
        workspace_id=workspace_id,
    )

    db.add(task)
    await db.flush()

    if membership:
        notification = Notification(        #Notification 
            user_id=membership.user_id,
            task_id=task.id,
            workspace_id=workspace_id,
            message=f"You have been assigned a new task: {task.title}",
            is_read=False,
        )
        db.add(notification)

    outbox_events = []
    result = await db.execute(
        select(Webhook).where(
            Webhook.workspace_id == workspace_id,
            Webhook.is_active == True,
        )
    )

    active_webhooks = result.scalars().all()

    for webhook in active_webhooks:
        if "task.created" not in webhook.events:
            continue
        outbox_events.append(
            OutboxEvent(
                kind="webhook",
                payload={
                    "url": webhook.url,
                    "event": "task.created",
                    "payload": {
                        "task_id": task.id,
                        "title": task.title,
                        "created_by": current_user.name,
                        "workspace_id": workspace_id,
                    },
                },
            )
        )

    if membership:
        for webhook in active_webhooks:
            if "task.assigned" not in webhook.events:
                continue
            outbox_events.append(
                OutboxEvent(
                    kind="webhook",
                    payload={
                        "url": webhook.url,
                        "event": "task.assigned",
                        "payload": {
                            "task_id": task.id,
                            "title": task.title,
                            "assigned_to": member.name,
                            "assigned_to_id": membership.id,
                            "workspace_id": workspace_id,
                        },
                    },
                )
            )

        outbox_events.append(
            OutboxEvent(
                kind="assignment_email",
                payload={
                    "email": "mairafaisal55@gmail.com",
                    "task_title": task.title,
                },
            )
        )

    db.add_all(outbox_events)
    await db.commit()

    for event in outbox_events:
        await queue.enqueue_outbox_event(event.id)

    await db.refresh(task)

    return TaskResponse(
        id=task.id,
        created_by_id=current_user.id,
        created_by_name=current_user.name,
        workspace_id=workspace.id,
        workspace_name=workspace.name,
        assigned_to_id=task.assigned_to_id,
        assignee_name=member.name if member else None,
        title=task.title,
        description=task.description,
        due_date=task.due_date,
        status=task.status,
        created_at=task.created_at,
    )



@router.get(
    "/{workspace_id}/tasks",
    response_model=list[TaskResponse],
    status_code=status.HTTP_200_OK,
)
async def get_task(
    workspace_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    print(TaskStatus.TODO.value)
    result = await db.execute(select(WorkSpace).where(WorkSpace.id == workspace_id))
    workspace = result.scalar_one_or_none()

    if not workspace:
        raise HTTPException(status_code=404, detail="Workspace not found")

    result = await db.execute(
        select(MemberShip).where(
            MemberShip.workspace_id == workspace_id,
            MemberShip.user_id == current_user.id,
            MemberShip.status == Status.ACTIVE,
        )
    )

    membership = result.scalar_one_or_none()

    if not membership:
        raise HTTPException(status_code=403, detail="Not a member")

    Creator = aliased(User)
    Assignee = aliased(User)

    result = await db.execute(
        select(Task, WorkSpace.name, Creator.name, Assignee.name)
        .join(WorkSpace, WorkSpace.id == Task.workspace_id)
        .join(Creator, Creator.id == Task.created_by_id)
        .outerjoin(
            MemberShip,
            and_(
                Task.assigned_to_id == MemberShip.id, MemberShip.status == Status.ACTIVE
            ),
        )
        .outerjoin(Assignee, Assignee.id == MemberShip.user_id)
        .where(Task.workspace_id == workspace_id)
    )

    task = result.all()

    all_tasks = []

    for task, workspace, creator, assignee in task:
        response = TaskResponse(
            id=task.id,
            created_by_id=task.created_by_id,
            created_by_name=creator,
            workspace_id=task.workspace_id,
            workspace_name=workspace,
            assigned_to_id=task.assigned_to_id,
            assignee_name=assignee,
            title=task.title,
            description=task.description,
            due_date=task.due_date,
            status=task.status,
            created_at=task.created_at,
        )
        all_tasks.append(response)

    return all_tasks


@router.put(
    "/{workspace_id}/tasks/{task_id}",
    response_model=TaskResponse,
    status_code=status.HTTP_200_OK,
)
async def update_task(
    workspace_id: int,
    task_id: int,
    task_data: TaskCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(WorkSpace).where(WorkSpace.id == workspace_id))
    workspace = result.scalar_one_or_none()

    if not workspace:
        raise HTTPException(status_code=404, detail="Workspace not found")

    result = await db.execute(
        select(MemberShip).where(
            MemberShip.user_id == current_user.id,
            MemberShip.workspace_id == workspace_id,
            MemberShip.role == UserRole.ADMIN,
            MemberShip.status == Status.ACTIVE,
        )
    )
    admin = result.scalar_one_or_none()

    if not admin:
        raise HTTPException(status_code=403, detail="Not admin")
    member = None

    if task_data.assigned_to_id is not None:
        result = await db.execute(
            select(MemberShip).where(
                MemberShip.id == task_data.assigned_to_id,
                MemberShip.workspace_id == workspace_id,
                MemberShip.status == Status.ACTIVE,
            )
        )
        membership = result.scalar_one_or_none()

        if not membership:
            raise HTTPException(status_code=404, detail="Member not found")

        result = await db.execute(select(User).where(User.id == membership.user_id))
        member = result.scalar_one_or_none()

    result = await db.execute(
        select(Task).where(Task.id == task_id, Task.workspace_id == workspace_id)
    )
    task = result.scalar_one_or_none()

    if not task:
        raise HTTPException(status_code=404, detail="Task not found")

    assignee_changed = task.assigned_to_id != task_data.assigned_to_id
    task.assigned_to_id = task_data.assigned_to_id
    task.title = task_data.title
    if "description" in task_data.model_fields_set:
        task.description = task_data.description
    if "due_date" in task_data.model_fields_set:
        task.due_date = task_data.due_date

    if assignee_changed and membership:
        db.add(
            Notification(
                user_id=membership.user_id,
                task_id=task.id,
                workspace_id=workspace_id,
                message=f"You have been assigned a task: {task.title}",
                is_read=False,
            )
        )

    await db.commit()
    await db.refresh(task)

    result = await db.execute(select(User).where(User.id == task.created_by_id))
    creator = result.scalar_one_or_none()

    return TaskResponse(
        id=task.id,
        created_by_id=task.created_by_id,
        created_by_name=creator.name if creator else None,
        workspace_id=task.workspace_id,
        workspace_name=workspace.name,
        assigned_to_id=task.assigned_to_id,
        assignee_name=member.name if member else None,
        title=task.title,
        description=task.description,
        due_date=task.due_date,
        status=task.status,
        created_at=task.created_at,
    )


@router.patch(
    "/{workspace_id}/tasks/{task_id}/status",
    response_model=TaskResponse,
    status_code=status.HTTP_200_OK,
)
async def update_task_status(
    workspace_id: int,
    task_id: int,
    task_data: TaskStatusUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):

    result = await db.execute(select(WorkSpace).where(WorkSpace.id == workspace_id))
    workspace = result.scalar_one_or_none()
    if not workspace:
        raise HTTPException(status_code=404, detail="Workspace not found")

    result = await db.execute(
        select(MemberShip).where(
            MemberShip.user_id == current_user.id,
            MemberShip.workspace_id == workspace_id,
            MemberShip.status == Status.ACTIVE,
        )
    )
    membership = result.scalar_one_or_none()
    if not membership:
        raise HTTPException(status_code=403, detail="Not an active workspace member")

    result = await db.execute(
        select(Task).where(Task.id == task_id, Task.workspace_id == workspace_id)
    )
    task = result.scalar_one_or_none()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")

    if membership.role != UserRole.ADMIN:
        assigned_membership_result = await db.execute(
            select(MemberShip.id).where(
                MemberShip.id == task.assigned_to_id,
                MemberShip.user_id == current_user.id,
                MemberShip.workspace_id == workspace_id,
                MemberShip.status == Status.ACTIVE,
            )
        )
        if assigned_membership_result.scalar_one_or_none() is None:
            raise HTTPException(
                status_code=403,
                detail="Members can only change the status of tasks assigned to them.",
            )

    task.status = task_data.status

    await db.commit()
    await db.refresh(task)
    assignee_name = None

    if task.assigned_to_id is not None:
        result = await db.execute(
            select(MemberShip).where(
                MemberShip.id == task.assigned_to_id,
                MemberShip.workspace_id == workspace_id,
                MemberShip.status == Status.ACTIVE,
            )
        )
        assigned_membership = result.scalar_one_or_none()

        if assigned_membership:
            result = await db.execute(
                select(User).where(User.id == assigned_membership.user_id)
            )
            assignee = result.scalar_one_or_none()

            if assignee:
                assignee_name = assignee.name

    result = await db.execute(select(User).where(User.id == task.created_by_id))
    creator = result.scalar_one_or_none()

    return TaskResponse(
        id=task.id,
        created_by_id=task.created_by_id,
        created_by_name=creator.name if creator else None,
        workspace_id=task.workspace_id,
        workspace_name=workspace.name,
        assigned_to_id=task.assigned_to_id,
        assignee_name=assignee_name,
        title=task.title,
        description=task.description,
        due_date=task.due_date,
        status=task.status,
        created_at=task.created_at,
    )


@router.delete(
    "/{workspace_id}/tasks/{task_id}", status_code=status.HTTP_204_NO_CONTENT
)
async def delete_task(
    workspace_id: int,
    task_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(WorkSpace).where(WorkSpace.id == workspace_id))
    workspace = result.scalar_one_or_none()

    if not workspace:
        raise HTTPException(status_code=404, detail="Workspace not found")

    result = await db.execute(
        select(MemberShip).where(
            MemberShip.user_id == current_user.id,
            MemberShip.workspace_id == workspace_id,
            MemberShip.role == UserRole.ADMIN,
            MemberShip.status == Status.ACTIVE,
        )
    )
    admin = result.scalar_one_or_none()

    if not admin:
        raise HTTPException(status_code=403, detail="Not admin")

    result = await db.execute(
        select(Task).where(Task.id == task_id, Task.workspace_id == workspace_id)
    )
    task = result.scalar_one_or_none()

    if not task:
        raise HTTPException(status_code=404, detail="Task not found")

    await db.delete(task)
    await db.commit()
    return {"message": "Task Removed Successfully"}
