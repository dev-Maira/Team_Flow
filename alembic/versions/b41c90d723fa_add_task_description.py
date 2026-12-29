"""add nullable task description

Revision ID: b41c90d723fa
Revises: 0f309a7c12e1
Create Date: 2026-12-27 18:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "b41c90d723fa"
down_revision: Union[str, Sequence[str], None] = "0f309a7c12e1"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "tasks",
        sa.Column("description", sa.Text(), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("tasks", "description")
