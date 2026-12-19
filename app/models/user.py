from sqlalchemy import DateTime, func, Integer, String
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

class User(Base):
    __tablename__ = "users"
    
    id: Mapped[int] = mapped_column(Integer,primary_key=True)
    name: Mapped[str] = mapped_column(String,nullable=False,index=True)
    email: Mapped[str] = mapped_column(String(100),unique=True,nullable=False,index=True)
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    created_at: Mapped[datetime.datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    membership: Mapped[list["MemberShip"]] = relationship(back_populates="user")
    task: Mapped[list["Task"]] = relationship(back_populates="user")
    notification: Mapped["Notification"] = relationship(back_populates="user")

                                                        

