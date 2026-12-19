from sqlalchemy import DateTime, func, Integer, String,ForeignKey,UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column,relationship
from app.db.base import Base
import datetime
from enum import Enum as PyEnum
from sqlalchemy import Enum as SQLAlchemyEnum

from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from app.models.membership import MemberShip
    from app.models.task import Task
    from app.models.notification import Notification
    
class WorkSpace(Base):
    __tablename__ = "workspaces"

    id: Mapped[int] = mapped_column(Integer,primary_key=True)
    name: Mapped[str] = mapped_column(String,nullable=False,index=True)
    created_at: Mapped[datetime.datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    membership: Mapped[list["MemberShip"]] = relationship(back_populates="workspace",cascade="all, delete-orphan")
    task: Mapped[list["Task"]] = relationship(back_populates="workspace",cascade="all, delete-orphan")
    notification: Mapped["Notification"] = relationship(back_populates="workspace")
