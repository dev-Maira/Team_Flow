from sqlalchemy import DateTime, func, Integer, String,ForeignKey,UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column,relationship
from app.db.base import Base
import datetime
from enum import Enum as PyEnum
from sqlalchemy import Enum as SQLAlchemyEnum

from typing import TYPE_CHECKING

if TYPE_CHECKING:    
     from app.models.user import User
     from app.models.workspace import WorkSpace
     from app.models.task import Task


class UserRole(PyEnum):
     ADMIN = "admin" 
     MEMBER = "member"

class Status(PyEnum):
     ACTIVE = "active" 
     REMOVED = "removed"

class MemberShip(Base):
    __tablename__ = "memberships"

    id: Mapped[int] = mapped_column(Integer,primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id",ondelete="CASCADE"),nullable=False)
    workspace_id: Mapped[int] = mapped_column(ForeignKey("workspaces.id",ondelete="CASCADE"),nullable=False)
    role: Mapped[UserRole] = mapped_column(SQLAlchemyEnum(UserRole),default=UserRole.MEMBER, nullable=False)
    status: Mapped[Status] = mapped_column(SQLAlchemyEnum(Status),default=Status.ACTIVE, nullable=False)
    created_at: Mapped[datetime.datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    user: Mapped["User"] = relationship(back_populates="membership")                
    workspace: Mapped["WorkSpace"] = relationship(back_populates="membership")
    task: Mapped[list["Task"]] = relationship(back_populates="membership")

    __table_args__ = (
            UniqueConstraint(
                "user_id",
                "workspace_id",
                name="uq_user_workspace"
            ),
    )


    
