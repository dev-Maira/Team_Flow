"""add task status

Revision ID: dd2282628060
Revises: a6237419a1e3
Create Date: 2026-11-26 08:36:52.656189

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


# revision identifiers, used by Alembic.
revision: str = 'dd2282628060'
down_revision: Union[str, Sequence[str], None] = 'a6237419a1e3'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None



def upgrade() -> None:
    taskstatus = postgresql.ENUM(
        'todo',
        'in_progress',
        'completed',
        name='taskstatus'
    )

    taskstatus.create(op.get_bind(), checkfirst=True)

    op.add_column(
        'tasks',
        sa.Column(
            'status',
            postgresql.ENUM(
                'todo',
                'in_progress',
                'completed',
                name='taskstatus',
                create_type=False
            ),
            nullable=False,
            server_default='todo'
        )
    )


def downgrade() -> None:
    op.drop_column('tasks', 'status')

    taskstatus = postgresql.ENUM(
        'todo',
        'in_progress',
        'completed',
        name='taskstatus'
    )

    taskstatus.drop(op.get_bind(), checkfirst=True)
