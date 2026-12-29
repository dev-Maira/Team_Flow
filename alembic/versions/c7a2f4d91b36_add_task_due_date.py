"""add nullable task due date

Revision ID: c7a2f4d91b36
Revises: b41c90d723fa
Create Date: 2026-12-27 19:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "c7a2f4d91b36"
down_revision: Union[str, Sequence[str], None] = "b41c90d723fa"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "tasks",
        sa.Column("due_date", sa.Date(), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("tasks", "due_date")
