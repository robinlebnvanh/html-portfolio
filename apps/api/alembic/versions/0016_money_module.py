"""Add personal finance wallets, categories and transactions.

Revision ID: 0016_money_module
Revises: 0015_projects_companies
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0016_money_module"
down_revision: Union[str, Sequence[str], None] = "0015_projects_companies"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "money_wallets",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("name", sa.String(160), nullable=False),
        sa.Column("wallet_type", sa.String(40), nullable=False, server_default="bank"),
        sa.Column("currency", sa.String(3), nullable=False),
        sa.Column("opening_balance", sa.Numeric(14, 2), nullable=False, server_default="0"),
        sa.Column("is_tax_reserve", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("include_in_total", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("archived_at", sa.String(35)),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
        sa.CheckConstraint("currency IN ('AUD', 'VND')", name="ck_money_wallets_currency"),
        sa.CheckConstraint("opening_balance >= 0", name="ck_money_wallets_opening_balance"),
    )
    op.create_table(
        "money_categories",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("category_type", sa.String(20), nullable=False),
        sa.Column("parent_id", sa.Integer(), sa.ForeignKey("money_categories.id", ondelete="RESTRICT")),
        sa.Column("color", sa.String(20)),
        sa.Column("icon", sa.String(40)),
        sa.Column("is_system", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("archived_at", sa.String(35)),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
        sa.CheckConstraint("category_type IN ('income', 'expense')", name="ck_money_categories_type"),
        sa.UniqueConstraint("category_type", "name", "parent_id", name="uq_money_categories_name_parent"),
    )
    op.create_table(
        "money_transactions",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("transaction_date", sa.String(10), nullable=False),
        sa.Column("transaction_type", sa.String(20), nullable=False),
        sa.Column("amount", sa.Numeric(14, 2), nullable=False),
        sa.Column("currency", sa.String(3), nullable=False),
        sa.Column("wallet_id", sa.Integer(), sa.ForeignKey("money_wallets.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("to_wallet_id", sa.Integer(), sa.ForeignKey("money_wallets.id", ondelete="RESTRICT")),
        sa.Column("category_id", sa.Integer(), sa.ForeignKey("money_categories.id", ondelete="RESTRICT")),
        sa.Column("merchant", sa.String(160)),
        sa.Column("note", sa.Text),
        sa.Column("status", sa.String(20), nullable=False, server_default="cleared"),
        sa.Column("source_type", sa.String(60)),
        sa.Column("source_id", sa.String(80)),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
        sa.CheckConstraint("transaction_type IN ('expense', 'income', 'transfer', 'adjustment')", name="ck_money_transactions_type"),
        sa.CheckConstraint("status IN ('planned', 'cleared', 'reconciled')", name="ck_money_transactions_status"),
        sa.CheckConstraint("amount >= 0", name="ck_money_transactions_amount"),
        sa.CheckConstraint("currency IN ('AUD', 'VND')", name="ck_money_transactions_currency"),
        sa.UniqueConstraint("source_type", "source_id", name="uq_money_transactions_source"),
    )
    op.create_index("ix_money_transactions_date", "money_transactions", ["transaction_date"])
    op.create_index("ix_money_transactions_wallet", "money_transactions", ["wallet_id"])
    op.create_index("ix_money_categories_parent", "money_categories", ["parent_id"])


def downgrade() -> None:
    op.drop_index("ix_money_categories_parent", table_name="money_categories")
    op.drop_index("ix_money_transactions_wallet", table_name="money_transactions")
    op.drop_index("ix_money_transactions_date", table_name="money_transactions")
    op.drop_table("money_transactions")
    op.drop_table("money_categories")
    op.drop_table("money_wallets")
