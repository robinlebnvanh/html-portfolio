"""Add block-based page content to People records.

Revision ID: 0018_people_page_content
Revises: 0017_money_performance_indexes
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0018_people_page_content"
down_revision: Union[str, Sequence[str], None] = "0017_money_performance_indexes"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("people") as batch:
        batch.add_column(sa.Column("page_content_json", sa.Text(), nullable=False, server_default="[]"))


def downgrade() -> None:
    with op.batch_alter_table("people") as batch:
        batch.drop_column("page_content_json")
