from sqlalchemy import DateTime, func, Integer, String,ForeignKey,Boolean
from sqlalchemy.orm import Mapped, mapped_column,relationship
from app.db.base import Base
import datetime

from typing import TYPE_CHECKING
if TYPE_CHECKING:    
     from app.models.user import User
     from app.models.workspace import WorkSpace
     from app.models.task import Task


class Notification(Base):
    __tablename__ = "notifications"

    id: Mapped[int] = mapped_column(Integer,primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id",ondelete="CASCADE"),nullable=False)
    task_id: Mapped[int | None] = mapped_column(ForeignKey("tasks.id", ondelete="SET NULL"),nullable=True)
    workspace_id: Mapped[int] = mapped_column(ForeignKey("workspaces.id",ondelete="CASCADE"),nullable=False)
    message: Mapped[str] = mapped_column(String(300),nullable=False)
    is_read: Mapped[bool] = mapped_column(Boolean,nullable=False,default=False)
    created_at: Mapped[datetime.datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    task: Mapped["Task"] = relationship(back_populates="notification")
    user: Mapped["User"] = relationship(back_populates="notification")
    workspace: Mapped["WorkSpace"] = relationship(back_populates="notification")




    