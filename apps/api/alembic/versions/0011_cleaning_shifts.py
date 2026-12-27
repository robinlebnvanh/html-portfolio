"""Add database-backed cleaning shift records.

Revision ID: 0011_cleaning_shifts
Revises: 0010_stock_analysis_learning
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0011_cleaning_shifts"
down_revision: Union[str, Sequence[str], None] = "0010_stock_analysis_learning"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "cleaning_shifts",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("work_date", sa.String(length=10), nullable=False),
        sa.Column("start_time", sa.String(length=5), nullable=False),
        sa.Column("end_time", sa.String(length=5), nullable=False),
        sa.Column("break_minutes", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("address", sa.String(length=240), nullable=False),
        sa.Column("hourly_rate", sa.Numeric(10, 2), nullable=False),
        sa.Column("worked_hours", sa.Numeric(8, 2), nullable=False),
        sa.Column("gross_amount", sa.Numeric(12, 2), nullable=False),
        sa.Column("note", sa.Text()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
        sa.CheckConstraint("break_minutes >= 0", name="ck_cleaning_shifts_break_nonnegative"),
        sa.CheckConstraint("hourly_rate >= 0", name="ck_cleaning_shifts_rate_nonnegative"),
        sa.CheckConstraint("worked_hours >= 0", name="ck_cleaning_shifts_hours_nonnegative"),
        sa.CheckConstraint("gross_amount >= 0", name="ck_cleaning_shifts_amount_nonnegative"),
    )
    op.create_index(
        "ix_cleaning_shifts_work_date",
        "cleaning_shifts",
        ["work_date"],
    )


def downgrade() -> None:
    op.drop_index("ix_cleaning_shifts_work_date", table_name="cleaning_shifts")
    op.drop_table("cleaning_shifts")
