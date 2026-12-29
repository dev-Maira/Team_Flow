from fastapi import APIRouter, Depends, status
from sqlalchemy import String, cast, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.membership import MemberShip, Status
from app.models.task import Task, TaskStatus
from app.models.user import User
from app.schemas.dashboard import DashboardSummaryResponse

router = APIRouter()


@router.get("/summary", response_model=DashboardSummaryResponse, status_code=status.HTTP_200_OK)
async def get_dashboard_summary(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    user_workspace_ids = select(MemberShip.workspace_id).where(
        MemberShip.user_id == current_user.id,
        MemberShip.status == Status.ACTIVE,
    )
    membership_result = await db.execute(
        select(
            func.count(func.distinct(MemberShip.workspace_id)),
            func.count(func.distinct(MemberShip.user_id)),
        ).where(
            MemberShip.status == Status.ACTIVE,
            MemberShip.workspace_id.in_(user_workspace_ids),
        )
    )
    total_workspaces, total_team_members = membership_result.one()

    task_result = await db.execute(
        select(cast(Task.status, String), func.count(Task.id))
        .join(MemberShip, MemberShip.workspace_id == Task.workspace_id)
        .where(
            MemberShip.user_id == current_user.id,
            MemberShip.status == Status.ACTIVE,
        )
        .group_by(Task.status)
    )
    tasks_by_status = {task_status.name: 0 for task_status in TaskStatus}
    for task_status, count in task_result:
        tasks_by_status[str(task_status).upper()] = count

    assigned_tasks_result = await db.execute(
        select(func.count(Task.id))
        .join(MemberShip, MemberShip.id == Task.assigned_to_id)
        .where(
            MemberShip.user_id == current_user.id,
            MemberShip.workspace_id == Task.workspace_id,
            MemberShip.status == Status.ACTIVE,
            Task.workspace_id.in_(user_workspace_ids),
        )
    )

    return DashboardSummaryResponse(
        total_workspaces=total_workspaces,
        total_tasks=sum(tasks_by_status.values()),
        my_assigned_tasks=assigned_tasks_result.scalar_one(),
        tasks_by_status=tasks_by_status,
        total_team_members=total_team_members,
    )
