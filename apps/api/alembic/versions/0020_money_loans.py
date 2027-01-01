"""Add receivable and payable loan tracking to Money.

Revision ID: 0020_money_loans
Revises: 0019_people_important_dates
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0020_money_loans"
down_revision: Union[str, Sequence[str], None] = "0019_people_important_dates"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "money_loans",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("direction", sa.String(20), nullable=False),
        sa.Column("counterparty", sa.String(160), nullable=False),
        sa.Column("principal_amount", sa.Numeric(14, 2), nullable=False),
        sa.Column("currency", sa.String(3), nullable=False),
        sa.Column("start_date", sa.String(10), nullable=False),
        sa.Column("due_date", sa.String(10)),
        sa.Column("interest_rate", sa.Numeric(8, 4)),
        sa.Column("note", sa.Text),
        sa.Column("status", sa.String(20), nullable=False, server_default="active"),
        sa.Column("initial_transaction_id", sa.Integer(), sa.ForeignKey("money_transactions.id", ondelete="RESTRICT")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
        sa.CheckConstraint("direction IN ('receivable', 'payable')", name="ck_money_loans_direction"),
        sa.CheckConstraint("currency IN ('AUD', 'VND')", name="ck_money_loans_currency"),
        sa.CheckConstraint("principal_amount > 0", name="ck_money_loans_principal"),
        sa.CheckConstraint("status IN ('active', 'settled', 'overdue', 'cancelled')", name="ck_money_loans_status"),
    )
    op.create_table(
        "money_loan_payments",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("loan_id", sa.Integer(), sa.ForeignKey("money_loans.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("payment_date", sa.String(10), nullable=False),
        sa.Column("principal_amount", sa.Numeric(14, 2), nullable=False),
        sa.Column("interest_amount", sa.Numeric(14, 2), nullable=False, server_default="0"),
        sa.Column("wallet_id", sa.Integer(), sa.ForeignKey("money_wallets.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("transaction_id", sa.Integer(), sa.ForeignKey("money_transactions.id", ondelete="RESTRICT")),
        sa.Column("note", sa.Text),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
        sa.CheckConstraint("principal_amount >= 0", name="ck_money_loan_payments_principal"),
        sa.CheckConstraint("interest_amount >= 0", name="ck_money_loan_payments_interest"),
    )
    op.create_index("ix_money_loans_status_due_date", "money_loans", ["status", "due_date"])
    op.create_index("ix_money_loan_payments_loan", "money_loan_payments", ["loan_id"])


def downgrade() -> None:
    op.drop_index("ix_money_loan_payments_loan", table_name="money_loan_payments")
    op.drop_index("ix_money_loans_status_due_date", table_name="money_loans")
    op.drop_table("money_loan_payments")
    op.drop_table("money_loans")
