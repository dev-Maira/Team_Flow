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
import json
from app.core.redis import redis_client

router = APIRouter()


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

    if member:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="Member already exist!"
        )
    membership = MemberShip(
        user_id=email.id,
        workspace_id=workspace.id,
        role=UserRole.MEMBER,
        status=Status.ACTIVE,
    )

    db.add(membership)
    await db.commit()
    await redis_client.delete("memberships")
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
    cached_products = await redis_client.get("memberships")

    if cached_products:
        return json.loads(cached_products)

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
            MemberShip.status == Status.ACTIVE,
        )
    )

    role = result.scalar_one_or_none()

    if not role:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not admin")

    result = await db.execute(
        select(MemberShip).where(
            MemberShip.workspace_id == workspace_id, MemberShip.status == Status.ACTIVE
        )
    )

    members = result.scalars().all()

    all_members = []
    for member in members:
        result = await db.execute(select(User).where(User.id == member.user_id))

        user = result.scalar_one_or_none()

        if user is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Not Found "
            )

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
    await redis_client.set(
        f"memberships:{workspace_id}", json.dumps(all_members), ex=300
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
    await redis_client.delete("memberships")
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
    await redis_client.delete("memberships")

    return {"message": "Workspace removed successfully"}
