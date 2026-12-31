"""Add solar/lunar recurring dates to People profiles.

Revision ID: 0019_people_important_dates
Revises: 0018_people_page_content
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0019_people_important_dates"
down_revision: Union[str, Sequence[str], None] = "0018_people_page_content"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("people") as batch:
        batch.add_column(sa.Column("birthday_lunar", sa.String(length=10)))
        batch.add_column(sa.Column("anniversary_date", sa.String(length=10)))
        batch.add_column(sa.Column("anniversary_lunar", sa.String(length=10)))
        batch.add_column(sa.Column("death_date", sa.String(length=10)))
        batch.add_column(sa.Column("death_lunar", sa.String(length=10)))
        batch.add_column(sa.Column("date_reminders_enabled", sa.Boolean(), nullable=False, server_default=sa.true()))


def downgrade() -> None:
    with op.batch_alter_table("people") as batch:
        batch.drop_column("date_reminders_enabled")
        batch.drop_column("death_lunar")
        batch.drop_column("death_date")
        batch.drop_column("anniversary_lunar")
        batch.drop_column("anniversary_date")
        batch.drop_column("birthday_lunar")
