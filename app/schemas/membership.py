from pydantic import BaseModel,EmailStr,ConfigDict
from datetime import datetime

from app.models.membership import UserRole,Status

class MemberShipResponse(BaseModel):
    id:int
    user_id:int
    workspace_id:int
    role: UserRole
    status: Status
    created_at:datetime

    model_config = ConfigDict(from_attributes=True)

class MemberShipDetail(BaseModel):
    id: int
    user_id: int
    workspace_id: int
    name: str
    email: EmailStr
    role: UserRole
    status: Status
    created_at: datetime