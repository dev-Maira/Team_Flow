from pydantic import BaseModel,Field,ConfigDict,EmailStr
from datetime import datetime

class WorkSpaceCreate(BaseModel):
    name: str = Field(min_length=2, max_length=100)

class WorkSpaceResponse(BaseModel):
    id:int
    name:str
    created_at:datetime
    
    model_config = ConfigDict(from_attributes=True)   

class MemberInvite(BaseModel):
    email:EmailStr
                   
