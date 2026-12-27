"""Add weekly cleaning payment receipts.

Revision ID: 0012_weekly_payments
Revises: 0011_cleaning_shifts
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0012_weekly_payments"
down_revision: Union[str, Sequence[str], None] = "0011_cleaning_shifts"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "weekly_payments",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("week_start", sa.String(length=10), nullable=False),
        sa.Column("received_amount", sa.Numeric(12, 2), nullable=False),
        sa.Column("paid_at", sa.String(length=10), nullable=False),
        sa.Column("payment_method", sa.String(length=40)),
        sa.Column("note", sa.Text()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
        sa.CheckConstraint("received_amount >= 0", name="ck_weekly_payments_amount_nonnegative"),
        sa.UniqueConstraint("week_start", name="uq_weekly_payments_week_start"),
    )


def downgrade() -> None:
    op.drop_table("weekly_payments")
