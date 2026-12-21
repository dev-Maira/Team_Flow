from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    status,
)
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from app.db.session import get_db
from app.api.deps import get_current_user
from app.models.user import User
from app.models.workspace import WorkSpace
from app.models.membership import MemberShip, UserRole, Status
from app.models.webhook import Webhook
from app.schemas.webhook import WebhookCreate,WebhookResponse,WebhookUpdate
from app.core.webhook import validate_webhook_url

router = APIRouter()

@router.post("/{workspace_id}/webhooks", response_model=WebhookResponse, status_code=status.HTTP_201_CREATED)
async def create_webhook(
    workspace_id:int,
    webhook_data: WebhookCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(WorkSpace).where(WorkSpace.id == workspace_id)
    )
    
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
    
    try:
        await validate_webhook_url(str(webhook_data.url))
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=str(exc),
        ) from exc

    webhook = Webhook(
        workspace_id=workspace.id,
        url=str(webhook_data.url),
        events=webhook_data.events,
        is_active=True
    )

    db.add(webhook)
    await db.commit()
    await db.refresh(webhook)

    return webhook


@router.get("/{workspace_id}/webhooks", response_model=list[WebhookResponse], status_code=status.HTTP_200_OK)
async def get_webhook(
    workspace_id:int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
            select(WorkSpace).where(WorkSpace.id == workspace_id)
        )
        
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
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Does not exist")
    
    result = await db.execute(
    select(Webhook).where(
        Webhook.workspace_id == workspace_id
    )
)

    webhooks = result.scalars().all()

    return webhooks

@router.delete("/{workspace_id}/webhooks/{webhook_id}")
async def delete_webhook(
    workspace_id: int,
    webhook_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(WorkSpace).where(
            WorkSpace.id == workspace_id
        )
    )

    workspace = result.scalar_one_or_none()

    if not workspace:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Could not find Workspace.",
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
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only workspace admins can delete webhooks.",
        )

    result = await db.execute(
        select(Webhook).where(
            Webhook.id == webhook_id,
            Webhook.workspace_id == workspace_id,
        )
    )

    webhook = result.scalar_one_or_none()

    if not webhook:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Webhook not found.",
        )

    await db.delete(webhook)
    await db.commit()

    return {"message": "Webhook Removed Successfully"}

@router.put(
    "/{workspace_id}/webhooks/{webhook_id}",
    response_model=WebhookResponse,
    status_code=status.HTTP_200_OK,
)
async def update_webhook(
    workspace_id: int,
    webhook_id: int,
    webhook_data: WebhookUpdate,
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
                detail="Workspace not found.",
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
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only workspace admins can delete webhooks.",
        )
        
    result = await db.execute(
            select(Webhook).where(
                Webhook.id == webhook_id,
                Webhook.workspace_id == workspace_id,
            )
        )
    
    webhook = result.scalar_one_or_none()

    if not webhook:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Webhook not found.",
        )

    update_data = webhook_data.model_dump(exclude_unset=True)

    if "url" in update_data and update_data["url"] is None:
        raise HTTPException(status_code=422, detail="URL cannot be null")

    if "events" in update_data and update_data["events"] is None:
        raise HTTPException(status_code=422, detail="Events cannot be null")

    if not update_data:
        raise HTTPException(status_code=422, detail="At least one field must be updated")

    if "url" in update_data:
        try:
            await validate_webhook_url(str(update_data["url"]))
        except ValueError as exc:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail=str(exc),
            ) from exc

    if "url" in update_data:
        webhook.url = str(update_data["url"])

    if "events" in update_data:
        webhook.events = update_data["events"]

    if "is_active" in update_data:
        webhook.is_active = update_data["is_active"]

    await db.commit()
    await db.refresh(webhook)

    return webhook 