from pydantic import BaseModel
from datetime import date, datetime

from app.models.task import TaskStatus

class TaskCreate(BaseModel):
    assigned_to_id: int | None = None
    title:str
    description: str | None = None
    due_date: date | None = None

class TaskResponse(BaseModel):
    id: int
    created_by_id: int
    created_by_name: str | None = None
    workspace_id: int
    workspace_name:str
    assigned_to_id: int | None = None
    assignee_name: str | None = None
    title: str
    description: str | None = None
    due_date: date | None = None
    status:TaskStatus
    created_at: datetime

class TaskStatusUpdate(BaseModel):
    status: TaskStatus
        