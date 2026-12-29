import json
import logging

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    status,
    BackgroundTasks,
)
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.db.session import get_db
from app.models.workspace import WorkSpace
from app.schemas.workspace import WorkSpaceCreate, WorkSpaceResponse, MemberInvite
from app.schemas.membership import MemberShipResponse, MemberShipDetail
from app.models.membership import MemberShip, UserRole, Status
from app.api.deps import get_current_user
from app.models.user import User
from app.core.redis import redis_client
from redis.exceptions import RedisError

router = APIRouter()
logger = logging.getLogger(__name__)


@router.post("/", response_model=WorkSpaceResponse, status_code=status.HTTP_201_CREATED)
async def create_workspace(
    workspace_data: WorkSpaceCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    workspace = WorkSpace(
        name=workspace_data.name,
    )

    try:
        db.add(workspace)
        await db.flush()

        membership = MemberShip(
            user_id=current_user.id,
            workspace_id=workspace.id,
            role=UserRole.ADMIN,
            status=Status.ACTIVE,
        )

        db.add(membership)
        await db.commit()
        await db.refresh(workspace)

        return workspace

    except IntegrityError:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Could not create workspace due to a database conflict.",
        )


@router.get("/", response_model=list[WorkSpaceResponse], status_code=status.HTTP_200_OK)
async def list_workspaces(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(WorkSpace)
        .join(MemberShip, MemberShip.workspace_id == WorkSpace.id)
        .where(
            MemberShip.user_id == current_user.id,
            MemberShip.status == Status.ACTIVE,
        )
        .order_by(WorkSpace.created_at.desc(), WorkSpace.id.desc())
    )
    return result.scalars().all()


@router.post(
    "/{workspace_id}/members",
    response_model=MemberShipResponse,
    status_code=status.HTTP_201_CREATED,
)
async def add_members(
    workspace_data: MemberInvite,
    workspace_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):

    result = await db.execute(select(WorkSpace).where(WorkSpace.id == workspace_id))

    workspace = result.scalar_one_or_none()

    if not workspace:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Could not find Workspace."
        )

    result = await db.execute(
        select(MemberShip).where(
            MemberShip.user_id == current_user.id,
            MemberShip.workspace_id == workspace_id,
            MemberShip.role == UserRole.ADMIN,
            MemberShip.status == Status.ACTIVE,
        )
    )

    role = result.scalar_one_or_none()

    if not role:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not admin")

    result = await db.execute(select(User).where(User.email == workspace_data.email))

    email = result.scalar_one_or_none()

    if not email:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Could not find Email"
        )

    result = await db.execute(
        select(MemberShip).where(
            MemberShip.user_id == email.id, MemberShip.workspace_id == workspace_id
        )
    )

    member = result.scalar_one_or_none()

    if member and member.status == Status.ACTIVE:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="Member already exist!"
        )

    if member:
        membership = member
        membership.role = UserRole.MEMBER
        membership.status = Status.ACTIVE
    else:
        membership = MemberShip(
            user_id=email.id,
            workspace_id=workspace.id,
            role=UserRole.MEMBER,
            status=Status.ACTIVE,
        )
        db.add(membership)

    await db.commit()
    try:
        await redis_client.delete(f"memberships:{workspace_id}")
    except RedisError:
        logger.warning(
            "Could not invalidate cached memberships for workspace %s",
            workspace_id,
            exc_info=True,
        )
    await db.refresh(membership)

    return membership


@router.get(
    "/{workspace_id}/members",
    response_model=list[MemberShipDetail],
    status_code=status.HTTP_200_OK,
)
async def get_members(
    workspace_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(WorkSpace).where(WorkSpace.id == workspace_id)
    )
    workspace = result.scalar_one_or_none()

    if not workspace:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Workspace not Found!",
        )

    result = await db.execute(
        select(MemberShip).where(
            MemberShip.user_id == current_user.id,
            MemberShip.workspace_id == workspace_id,
            MemberShip.status == Status.ACTIVE,
        )
    )
    role = result.scalar_one_or_none()

    if not role:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not a workspace member",
        )

    cache_key = f"memberships:{workspace_id}"

    try:
        cached_members = await redis_client.get(cache_key)
        if cached_members:
            return json.loads(cached_members)
    except RedisError:
        logger.warning(
            "Could not read cached memberships for workspace %s",
            workspace_id,
            exc_info=True,
        )

    result = await db.execute(
        select(MemberShip).where(
            MemberShip.workspace_id == workspace_id,
            MemberShip.status == Status.ACTIVE,
        )
    )
    members = result.scalars().all()

    all_members = []

    for member in members:
        result = await db.execute(
            select(User).where(User.id == member.user_id)
        )
        user = result.scalar_one_or_none()

        if user is None:
            continue

        membership = MemberShipDetail(
            id=member.id,
            user_id=user.id,
            workspace_id=workspace.id,
            name=user.name,
            email=user.email,
            role=member.role,
            status=member.status,
            created_at=member.created_at,
        )

        all_members.append(membership.model_dump(mode="json"))

    try:
        await redis_client.set(
            cache_key,
            json.dumps(all_members),
            ex=300,
        )
    except RedisError:
        logger.warning(
            "Could not cache memberships for workspace %s",
            workspace_id,
            exc_info=True,
        )

    return all_members

@router.delete("/{workspace_id}/members/{user_id}")
async def remove_members(
    workspace_id: int,
    user_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(WorkSpace).where(WorkSpace.id == workspace_id))

    workspace = result.scalar_one_or_none()

    if not workspace:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Workspace not Found!"
        )

    result = await db.execute(
        select(MemberShip).where(
            MemberShip.user_id == current_user.id,
            MemberShip.workspace_id == workspace_id,
            MemberShip.role == UserRole.ADMIN,
            MemberShip.status == Status.ACTIVE,
        )
    )

    role = result.scalar_one_or_none()

    if not role:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not admin")

    if user_id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You cannot remove yourself. Delete the workspace instead.",
        )

    result = await db.execute(
        select(MemberShip).where(
            MemberShip.user_id == user_id,
            MemberShip.workspace_id == workspace.id,
            MemberShip.status == Status.ACTIVE,
        )
    )

    member = result.scalar_one_or_none()

    if not member:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not Found")

    member.status = Status.REMOVED

    await db.commit()
    try:
        await redis_client.delete(f"memberships:{workspace_id}")
    except RedisError:
        logger.warning(
            "Could not invalidate cached memberships for workspace %s",
            workspace_id,
            exc_info=True,
        )
    await db.refresh(member)

    return {"message": "Member removed successfully"}


@router.delete("/{workspace_id}")
async def delete_workspace(
    workspace_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(WorkSpace).where(WorkSpace.id == workspace_id))

    workspace = result.scalar_one_or_none()

    if not workspace:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Workspace not Found!"
        )

    result = await db.execute(
        select(MemberShip).where(
            MemberShip.user_id == current_user.id,
            MemberShip.workspace_id == workspace_id,
            MemberShip.role == UserRole.ADMIN,
            MemberShip.status == Status.ACTIVE,
        )
    )

    role = result.scalar_one_or_none()

    if not role:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not admin")

    await db.delete(workspace)
    await db.commit()
    try:
        await redis_client.delete(f"memberships:{workspace_id}")
    except RedisError:
        logger.warning(
            "Could not invalidate cached memberships for workspace %s",
            workspace_id,
            exc_info=True,
        )

    return {"message": "Workspace removed successfully"}
