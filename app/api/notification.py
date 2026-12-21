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
from app.models.notification import Notification
from app.schemas.notification import NotificationResponse
from app.api.deps import get_current_user
from app.models.user import User


router = APIRouter()


@router.get(
    "/",
    response_model=list[NotificationResponse],
    status_code=status.HTTP_200_OK,
)
async def get_notification(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Notification)
        .where(
            Notification.user_id == current_user.id,
            Notification.workspace_id.in_(
                select(MemberShip.workspace_id).where(
                    MemberShip.user_id == current_user.id,
                    MemberShip.status == Status.ACTIVE,
                )
            ),
        )
        .order_by(Notification.created_at.desc())
    )

    notifications = result.scalars().all()

    return notifications

@router.patch(
    "/notification/{notification_id}/read",
    status_code=status.HTTP_200_OK,
)
async def update_notification(
    notification_id:int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Notification).where(
            Notification.id == notification_id,
            Notification.user_id == current_user.id,
            Notification.workspace_id.in_(
                select(MemberShip.workspace_id).where(
                    MemberShip.user_id == current_user.id,
                    MemberShip.status == Status.ACTIVE,
                )
            ),
        )
    )    
    
    notification = result.scalar_one_or_none()
    
    if not notification:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Not Found"
        )
    
    notification.is_read = True
    
    await db.commit()
    await db.refresh(notification)
    return {"message": "Notification Seen"}

    
    

