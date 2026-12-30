"""Add indexes used by the Money dashboard filters and joins.

Revision ID: 0017_money_performance_indexes
Revises: 0016_money_module
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op


revision: str = "0017_money_performance_indexes"
down_revision: Union[str, Sequence[str], None] = "0016_money_module"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_index("ix_money_transactions_currency_date", "money_transactions", ["currency", "transaction_date"])
    op.create_index("ix_money_transactions_category", "money_transactions", ["category_id"])
    op.create_index("ix_money_transactions_to_wallet", "money_transactions", ["to_wallet_id"])
    op.create_index("ix_money_wallets_currency", "money_wallets", ["currency"])
    op.create_index("ix_money_categories_type_archived", "money_categories", ["category_type", "archived_at"])


def downgrade() -> None:
    op.drop_index("ix_money_categories_type_archived", table_name="money_categories")
    op.drop_index("ix_money_wallets_currency", table_name="money_wallets")
    op.drop_index("ix_money_transactions_to_wallet", table_name="money_transactions")
    op.drop_index("ix_money_transactions_category", table_name="money_transactions")
    op.drop_index("ix_money_transactions_currency_date", table_name="money_transactions")
