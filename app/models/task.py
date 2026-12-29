from sqlalchemy import Date, DateTime, func, Integer, String, Text, ForeignKey, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column,relationship
from app.db.base import Base
import datetime
from enum import Enum as PyEnum
from sqlalchemy import Enum as SQLAlchemyEnum

from typing import TYPE_CHECKING
if TYPE_CHECKING:    
     from app.models.user import User
     from app.models.workspace import WorkSpace
     from app.models.membership import MemberShip
     from app.models.notification import Notification

class TaskStatus(PyEnum):
    TODO = "todo"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"



class Task(Base):
    __tablename__ = "tasks"

    id: Mapped[int] = mapped_column(Integer,primary_key=True)
    created_by_id: Mapped[int] = mapped_column(ForeignKey("users.id",ondelete="SET NULL"),nullable=True)
    workspace_id: Mapped[int] = mapped_column(ForeignKey("workspaces.id",ondelete="CASCADE"),nullable=False)
    assigned_to_id: Mapped[int | None] = mapped_column(ForeignKey("memberships.id", ondelete="SET NULL"),nullable=True)
    title: Mapped[str] = mapped_column(String,nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    due_date: Mapped[datetime.date | None] = mapped_column(Date, nullable=True)
    status: Mapped[TaskStatus] = mapped_column(
    SQLAlchemyEnum(TaskStatus,values_callable=lambda enum_cls: [member.value for member in enum_cls]),default=TaskStatus.TODO,nullable=False)
    created_at: Mapped[datetime.datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    user: Mapped["User"] = relationship(back_populates="task")                
    workspace: Mapped["WorkSpace"] = relationship(back_populates="task")
    membership : Mapped["MemberShip| None"] = relationship(back_populates="task")
    notification: Mapped["Notification"] = relationship(back_populates="task")
