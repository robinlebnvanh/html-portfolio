"""SQLAlchemy Core table definitions for the PRJ008 API data model.

These definitions describe the existing relational schema without changing the
current SQLite schema initializer. Core tables are used first because they map
cleanly to the current repository functions; ORM models can be introduced only
if the project later benefits from relationships and object mapping.
"""

from __future__ import annotations

import sqlalchemy as sa
from sqlalchemy import MetaData


metadata = MetaData()

stocks = sa.Table(
    "stocks",
    metadata,
    sa.Column("ticker", sa.String(length=12), primary_key=True),
    sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
)

portfolios = sa.Table(
    "portfolios",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("updated_at", sa.Text, nullable=False),
    sa.Column("note", sa.Text),
    sa.CheckConstraint("id = 1", name="ck_portfolios_singleton"),
)

holdings = sa.Table(
    "holdings",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("portfolio_id", sa.Integer, sa.ForeignKey("portfolios.id"), nullable=False),
    sa.Column("ticker", sa.String(length=12), sa.ForeignKey("stocks.ticker"), nullable=False),
    sa.Column("quantity", sa.Integer, nullable=False),
    sa.Column("avg_cost", sa.Integer, nullable=False),
    sa.Column("entry_date", sa.Text, nullable=False),
    sa.Column("stop_loss", sa.Integer),
    sa.Column("status", sa.String(length=40), nullable=False),
    sa.Column("note", sa.Text),
    sa.CheckConstraint("quantity >= 0", name="ck_holdings_quantity_nonnegative"),
    sa.CheckConstraint("avg_cost >= 0", name="ck_holdings_avg_cost_nonnegative"),
    sa.CheckConstraint("stop_loss IS NULL OR stop_loss >= 0", name="ck_holdings_stop_loss_nonnegative"),
    sa.UniqueConstraint("ticker", name="uq_holdings_ticker"),
)

holding_targets = sa.Table(
    "holding_targets",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("holding_id", sa.Integer, sa.ForeignKey("holdings.id", ondelete="CASCADE"), nullable=False),
    sa.Column("target_order", sa.Integer, nullable=False),
    sa.Column("price", sa.Integer, nullable=False),
    sa.CheckConstraint("target_order > 0", name="ck_holding_targets_order_positive"),
    sa.CheckConstraint("price >= 0", name="ck_holding_targets_price_nonnegative"),
    sa.UniqueConstraint("holding_id", "target_order", name="uq_holding_targets_order"),
)

watchlist_items = sa.Table(
    "watchlist_items",
    metadata,
    sa.Column("portfolio_id", sa.Integer, sa.ForeignKey("portfolios.id", ondelete="CASCADE"), nullable=False),
    sa.Column("ticker", sa.String(length=12), sa.ForeignKey("stocks.ticker"), nullable=False),
    sa.PrimaryKeyConstraint("portfolio_id", "ticker"),
)

journals = sa.Table(
    "journals",
    metadata,
    sa.Column("ticker", sa.String(length=12), sa.ForeignKey("stocks.ticker"), primary_key=True),
    sa.Column("buffett", sa.Text),
    sa.Column("updated_at", sa.Text),
)

journal_snapshots = sa.Table(
    "journal_snapshots",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("ticker", sa.String(length=12), sa.ForeignKey("journals.ticker", ondelete="CASCADE"), nullable=False),
    sa.Column("snapshot_date", sa.Text, nullable=False),
    sa.Column("price", sa.Integer, nullable=False),
    sa.Column("change_percent", sa.Float),
    sa.Column("rsi", sa.Float),
    sa.Column("macd", sa.Text),
    sa.Column("score", sa.Text),
    sa.Column("recommendation", sa.Text),
    sa.Column("note", sa.Text),
    sa.CheckConstraint("price >= 0", name="ck_journal_snapshots_price_nonnegative"),
    sa.CheckConstraint("rsi IS NULL OR (rsi >= 0 AND rsi <= 100)", name="ck_journal_snapshots_rsi_range"),
    sa.UniqueConstraint("ticker", "snapshot_date", name="uq_journal_snapshots_date"),
)

trades = sa.Table(
    "trades",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("ticker", sa.String(length=12), sa.ForeignKey("journals.ticker", ondelete="CASCADE"), nullable=False),
    sa.Column("trade_date", sa.Text, nullable=False),
    sa.Column("trade_type", sa.Text, nullable=False),
    sa.Column("quantity", sa.Integer, nullable=False, server_default="0"),
    sa.Column("price", sa.Integer, nullable=False),
    sa.Column("stop_loss", sa.Integer),
    sa.Column("pnl", sa.Text),
    sa.Column("note", sa.Text),
    sa.CheckConstraint("price >= 0", name="ck_trades_price_nonnegative"),
    sa.CheckConstraint("quantity >= 0", name="ck_trades_quantity_nonnegative"),
    sa.CheckConstraint("stop_loss IS NULL OR stop_loss >= 0", name="ck_trades_stop_loss_nonnegative"),
)

stock_analysis_reviews = sa.Table(
    "stock_analysis_reviews",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("ticker", sa.String(length=12), sa.ForeignKey("stocks.ticker"), nullable=False),
    sa.Column("prior_report_path", sa.Text, nullable=False),
    sa.Column("review_timestamp", sa.Text, nullable=False),
    sa.Column("evaluation_window", sa.Text),
    sa.Column("prior_strategy_mode", sa.Text),
    sa.Column("prior_recommendation", sa.Text),
    sa.Column("prior_levels", sa.Text),
    sa.Column("trigger_result", sa.Text),
    sa.Column("stop_target_order", sa.Text),
    sa.Column("return_mfe_mae", sa.Text),
    sa.Column("relative_return", sa.Text),
    sa.Column("outcome_class", sa.String(length=20), nullable=False),
    sa.Column("process_grade", sa.String(length=20), nullable=False),
    sa.Column("correct_items", sa.Text),
    sa.Column("gaps", sa.Text),
    sa.Column("error_tags", sa.Text, nullable=False, server_default="[]"),
    sa.Column("explanation", sa.Text),
    sa.Column("ticker_lesson", sa.Text),
    sa.Column("next_analysis_change", sa.Text),
    sa.Column("shared_lesson_candidate", sa.Text),
    sa.Column("payload_json", sa.Text, nullable=False, server_default="{}"),
    sa.Column("idempotency_key", sa.String(length=160), nullable=False),
    sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    sa.CheckConstraint(
        "outcome_class IN ('CORRECT', 'PARTIAL', 'WRONG', 'UNRESOLVED')",
        name="ck_stock_analysis_reviews_outcome",
    ),
    sa.CheckConstraint(
        "process_grade IN ('GOOD', 'MIXED', 'POOR', 'N/A')",
        name="ck_stock_analysis_reviews_process",
    ),
    sa.UniqueConstraint("idempotency_key", name="uq_stock_analysis_reviews_idempotency"),
)

stock_analysis_lessons = sa.Table(
    "stock_analysis_lessons",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("scope", sa.String(length=20), nullable=False),
    sa.Column("ticker", sa.String(length=12), sa.ForeignKey("stocks.ticker")),
    sa.Column("status", sa.String(length=20), nullable=False, server_default="candidate"),
    sa.Column("severity", sa.String(length=20), nullable=False, server_default="medium"),
    sa.Column("lesson", sa.Text, nullable=False),
    sa.Column("evidence_count", sa.Integer, nullable=False, server_default="1"),
    sa.Column("evidence_json", sa.Text, nullable=False, server_default="[]"),
    sa.Column("idempotency_key", sa.String(length=160), nullable=False),
    sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    sa.CheckConstraint("scope IN ('ticker', 'shared')", name="ck_stock_analysis_lessons_scope"),
    sa.CheckConstraint(
        "status IN ('candidate', 'validated', 'rejected')",
        name="ck_stock_analysis_lessons_status",
    ),
    sa.CheckConstraint(
        "severity IN ('low', 'medium', 'high')",
        name="ck_stock_analysis_lessons_severity",
    ),
    sa.CheckConstraint("evidence_count >= 1", name="ck_stock_analysis_lessons_evidence_count"),
    sa.UniqueConstraint("idempotency_key", name="uq_stock_analysis_lessons_idempotency"),
)

admin_audit_logs = sa.Table(
    "admin_audit_logs",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("actor", sa.String(length=254), nullable=False),
    sa.Column("action", sa.String(length=40), nullable=False),
    sa.Column("entity_type", sa.String(length=40), nullable=False),
    sa.Column("entity_id", sa.String(length=80)),
    sa.Column("ticker", sa.String(length=12)),
    sa.Column("before_json", sa.Text),
    sa.Column("after_json", sa.Text),
    sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
)

journal_entry_plans = sa.Table(
    "journal_entry_plans",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("ticker", sa.String(length=12), sa.ForeignKey("journals.ticker", ondelete="CASCADE"), nullable=False),
    sa.Column("plan_order", sa.Integer, nullable=False),
    sa.Column("condition", sa.Text, nullable=False),
    sa.Column("entry_text", sa.Text, nullable=False),
    sa.Column("stop_loss_action", sa.Text),
    sa.Column("target_text", sa.Text),
    sa.CheckConstraint("plan_order > 0", name="ck_journal_entry_plans_order_positive"),
    sa.UniqueConstraint("ticker", "plan_order", name="uq_journal_entry_plans_order"),
)

journal_positions = sa.Table(
    "journal_positions",
    metadata,
    sa.Column("ticker", sa.String(length=12), sa.ForeignKey("journals.ticker", ondelete="CASCADE"), primary_key=True),
    sa.Column("status", sa.Text, nullable=False),
    sa.Column("quantity", sa.Integer),
    sa.Column("avg_cost", sa.Integer),
    sa.Column("entry_date", sa.Text),
    sa.Column("invested_amount", sa.Integer),
    sa.CheckConstraint("quantity IS NULL OR quantity >= 0", name="ck_journal_positions_quantity_nonnegative"),
    sa.CheckConstraint("avg_cost IS NULL OR avg_cost >= 0", name="ck_journal_positions_avg_cost_nonnegative"),
    sa.CheckConstraint("invested_amount IS NULL OR invested_amount >= 0", name="ck_journal_positions_invested_nonnegative"),
)

journal_theses = sa.Table(
    "journal_theses",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("ticker", sa.String(length=12), sa.ForeignKey("journals.ticker", ondelete="CASCADE"), nullable=False),
    sa.Column("side", sa.Text, nullable=False),
    sa.Column("item_order", sa.Integer, nullable=False),
    sa.Column("content", sa.Text, nullable=False),
    sa.CheckConstraint("side IN ('bull', 'bear')", name="ck_journal_theses_side"),
    sa.CheckConstraint("item_order > 0", name="ck_journal_theses_order_positive"),
    sa.UniqueConstraint("ticker", "side", "item_order", name="uq_journal_theses_item"),
)

blog_posts = sa.Table(
    "blog_posts",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("slug", sa.String, nullable=False),
    sa.Column("title", sa.String, nullable=False),
    sa.Column("summary", sa.Text, nullable=False),
    sa.Column("cover_image_url", sa.Text),
    sa.Column("cover_image_alt", sa.String(length=220)),
    sa.Column("content", sa.Text, nullable=False),
    sa.Column("category", sa.String, nullable=False),
    sa.Column("tags", sa.Text, nullable=False, server_default="[]"),
    sa.Column("status", sa.String, nullable=False),
    sa.Column("published_at", sa.String),
    sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    sa.CheckConstraint("status IN ('draft', 'published')", name="ck_blog_posts_status"),
    sa.UniqueConstraint("slug", name="uq_blog_posts_slug"),
)

admin_users = sa.Table(
    "admin_users",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("email", sa.String, nullable=False),
    sa.Column("password_hash", sa.Text, nullable=False),
    sa.Column("role", sa.String, nullable=False, server_default="admin"),
    sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    sa.Column("last_login_at", sa.DateTime(timezone=True)),
    sa.CheckConstraint("role IN ('admin')", name="ck_admin_users_role"),
    sa.UniqueConstraint("email", name="uq_admin_users_email"),
)

portfolio_content = sa.Table(
    "portfolio_content",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("hero_eyebrow", sa.String(length=120), nullable=False),
    sa.Column("hero_title", sa.String(length=220), nullable=False),
    sa.Column("hero_intro", sa.Text, nullable=False),
    sa.Column("hero_location", sa.String(length=120), nullable=False),
    sa.Column("hero_experience", sa.String(length=120), nullable=False),
    sa.Column("about_title", sa.String(length=220), nullable=False),
    sa.Column("about_body", sa.Text, nullable=False),
    sa.Column("github_url", sa.String(length=300), nullable=False),
    sa.Column("studio_title", sa.String(length=220), nullable=False),
    sa.Column("studio_intro", sa.Text, nullable=False),
    sa.Column("offers", sa.Text, nullable=False),
    sa.Column("contact_title", sa.String(length=220), nullable=False),
    sa.Column("contact_intro", sa.Text, nullable=False),
    sa.Column("contact_email", sa.String(length=254), nullable=False),
    sa.Column("skills", sa.Text, nullable=False),
    sa.Column("projects", sa.Text, nullable=False),
    sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    sa.CheckConstraint("id = 1", name="ck_portfolio_content_singleton"),
)

service_leads = sa.Table(
    "service_leads",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("source", sa.String(length=80), nullable=False),
    sa.Column("channel", sa.String(length=40), nullable=False, server_default="form"),
    sa.Column("business_name", sa.String(length=160), nullable=False),
    sa.Column("customer_name", sa.String(length=160), nullable=False),
    sa.Column("email", sa.String(length=254)),
    sa.Column("phone", sa.String(length=40)),
    sa.Column("preferred_date", sa.String(length=20)),
    sa.Column("follow_up_at", sa.String(length=20)),
    sa.Column("package_name", sa.String(length=160), nullable=False),
    sa.Column("message", sa.Text, nullable=False),
    sa.Column("status", sa.String(length=30), nullable=False, server_default="new"),
    sa.Column("admin_note", sa.Text),
    sa.Column("job_stage", sa.String(length=30)),
    sa.Column("quoted_amount", sa.Integer),
    sa.Column("quote_currency", sa.String(length=10)),
    sa.Column("deadline_at", sa.String(length=20)),
    sa.Column("file_url", sa.String(length=500)),
    sa.Column("delivery_url", sa.String(length=500)),
    sa.Column("revision_count", sa.Integer, nullable=False, server_default="0"),
    sa.Column("paid_at", sa.String(length=20)),
    sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    sa.CheckConstraint(
        "status IN ('new', 'contacted', 'proposal_sent', 'booked', 'closed')",
        name="ck_service_leads_status",
    ),
    sa.CheckConstraint(
        "job_stage IS NULL OR job_stage IN ('awaiting_files', 'editing', 'review', 'revision', 'delivered', 'paid')",
        name="ck_service_leads_job_stage",
    ),
    sa.CheckConstraint(
        "quoted_amount IS NULL OR quoted_amount >= 0",
        name="ck_service_leads_quote_nonnegative",
    ),
    sa.CheckConstraint(
        "revision_count >= 0",
        name="ck_service_leads_revision_nonnegative",
    ),
)

service_lead_activities = sa.Table(
    "service_lead_activities",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("lead_id", sa.Integer, sa.ForeignKey("service_leads.id", ondelete="CASCADE"), nullable=False),
    sa.Column("activity_type", sa.String(length=40), nullable=False, server_default="note"),
    sa.Column("note", sa.Text, nullable=False),
    sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
)

cleaning_shifts = sa.Table(
    "cleaning_shifts",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("work_date", sa.String(length=10), nullable=False),
    sa.Column("start_time", sa.String(length=5), nullable=False),
    sa.Column("end_time", sa.String(length=5), nullable=False),
    sa.Column("break_minutes", sa.Integer, nullable=False, server_default="0"),
    sa.Column("address", sa.String(length=240), nullable=False),
    sa.Column("hourly_rate", sa.Numeric(10, 2), nullable=False),
    sa.Column("worked_hours", sa.Numeric(8, 2), nullable=False),
    sa.Column("gross_amount", sa.Numeric(12, 2), nullable=False),
    sa.Column("note", sa.Text),
    sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    sa.CheckConstraint("break_minutes >= 0", name="ck_cleaning_shifts_break_nonnegative"),
    sa.CheckConstraint("hourly_rate >= 0", name="ck_cleaning_shifts_rate_nonnegative"),
    sa.CheckConstraint("worked_hours >= 0", name="ck_cleaning_shifts_hours_nonnegative"),
    sa.CheckConstraint("gross_amount >= 0", name="ck_cleaning_shifts_amount_nonnegative"),
)

weekly_payments = sa.Table(
    "weekly_payments",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("week_start", sa.String(length=10), nullable=False),
    sa.Column("received_amount", sa.Numeric(12, 2), nullable=False),
    sa.Column("paid_at", sa.String(length=10), nullable=False),
    sa.Column("payment_method", sa.String(length=40)),
    sa.Column("note", sa.Text),
    sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    sa.CheckConstraint("received_amount >= 0", name="ck_weekly_payments_amount_nonnegative"),
    sa.UniqueConstraint("week_start", name="uq_weekly_payments_week_start"),
)

money_wallets = sa.Table(
    "money_wallets",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("name", sa.String(length=160), nullable=False),
    sa.Column("wallet_type", sa.String(length=40), nullable=False, server_default="bank"),
    sa.Column("currency", sa.String(length=3), nullable=False),
    sa.Column("opening_balance", sa.Numeric(14, 2), nullable=False, server_default="0"),
    sa.Column("is_tax_reserve", sa.Boolean, nullable=False, server_default=sa.false()),
    sa.Column("include_in_total", sa.Boolean, nullable=False, server_default=sa.true()),
    sa.Column("archived_at", sa.String(length=35)),
    sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    sa.CheckConstraint("currency IN ('AUD', 'VND')", name="ck_money_wallets_currency"),
    sa.CheckConstraint("opening_balance >= 0", name="ck_money_wallets_opening_balance"),
)

money_categories = sa.Table(
    "money_categories",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("name", sa.String(length=120), nullable=False),
    sa.Column("category_type", sa.String(length=20), nullable=False),
    sa.Column("parent_id", sa.Integer, sa.ForeignKey("money_categories.id", ondelete="RESTRICT")),
    sa.Column("color", sa.String(length=20)),
    sa.Column("icon", sa.String(length=40)),
    sa.Column("is_system", sa.Boolean, nullable=False, server_default=sa.false()),
    sa.Column("archived_at", sa.String(length=35)),
    sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    sa.CheckConstraint("category_type IN ('income', 'expense')", name="ck_money_categories_type"),
    sa.UniqueConstraint("category_type", "name", "parent_id", name="uq_money_categories_name_parent"),
)

money_transactions = sa.Table(
    "money_transactions",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("transaction_date", sa.String(length=10), nullable=False),
    sa.Column("transaction_type", sa.String(length=20), nullable=False),
    sa.Column("amount", sa.Numeric(14, 2), nullable=False),
    sa.Column("currency", sa.String(length=3), nullable=False),
    sa.Column("wallet_id", sa.Integer, sa.ForeignKey("money_wallets.id", ondelete="RESTRICT"), nullable=False),
    sa.Column("to_wallet_id", sa.Integer, sa.ForeignKey("money_wallets.id", ondelete="RESTRICT")),
    sa.Column("category_id", sa.Integer, sa.ForeignKey("money_categories.id", ondelete="RESTRICT")),
    sa.Column("merchant", sa.String(length=160)),
    sa.Column("note", sa.Text),
    sa.Column("status", sa.String(length=20), nullable=False, server_default="cleared"),
    sa.Column("source_type", sa.String(length=60)),
    sa.Column("source_id", sa.String(length=80)),
    sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    sa.CheckConstraint("transaction_type IN ('expense', 'income', 'transfer', 'adjustment')", name="ck_money_transactions_type"),
    sa.CheckConstraint("status IN ('planned', 'cleared', 'reconciled')", name="ck_money_transactions_status"),
    sa.CheckConstraint("amount >= 0", name="ck_money_transactions_amount"),
    sa.CheckConstraint("currency IN ('AUD', 'VND')", name="ck_money_transactions_currency"),
    sa.UniqueConstraint("source_type", "source_id", name="uq_money_transactions_source"),
)

money_loans = sa.Table(
    "money_loans",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("direction", sa.String(length=20), nullable=False),
    sa.Column("counterparty", sa.String(length=160), nullable=False),
    sa.Column("principal_amount", sa.Numeric(14, 2), nullable=False),
    sa.Column("currency", sa.String(length=3), nullable=False),
    sa.Column("start_date", sa.String(length=10), nullable=False),
    sa.Column("due_date", sa.String(length=10)),
    sa.Column("interest_rate", sa.Numeric(8, 4)),
    sa.Column("note", sa.Text),
    sa.Column("status", sa.String(length=20), nullable=False, server_default="active"),
    sa.Column("initial_transaction_id", sa.Integer, sa.ForeignKey("money_transactions.id", ondelete="RESTRICT")),
    sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    sa.CheckConstraint("direction IN ('receivable', 'payable')", name="ck_money_loans_direction"),
    sa.CheckConstraint("currency IN ('AUD', 'VND')", name="ck_money_loans_currency"),
    sa.CheckConstraint("principal_amount > 0", name="ck_money_loans_principal"),
    sa.CheckConstraint("status IN ('active', 'settled', 'overdue', 'cancelled')", name="ck_money_loans_status"),
)

money_loan_payments = sa.Table(
    "money_loan_payments",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("loan_id", sa.Integer, sa.ForeignKey("money_loans.id", ondelete="RESTRICT"), nullable=False),
    sa.Column("payment_date", sa.String(length=10), nullable=False),
    sa.Column("principal_amount", sa.Numeric(14, 2), nullable=False),
    sa.Column("interest_amount", sa.Numeric(14, 2), nullable=False, server_default="0"),
    sa.Column("wallet_id", sa.Integer, sa.ForeignKey("money_wallets.id", ondelete="RESTRICT"), nullable=False),
    sa.Column("transaction_id", sa.Integer, sa.ForeignKey("money_transactions.id", ondelete="RESTRICT")),
    sa.Column("note", sa.Text),
    sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    sa.CheckConstraint("principal_amount >= 0", name="ck_money_loan_payments_principal"),
    sa.CheckConstraint("interest_amount >= 0", name="ck_money_loan_payments_interest"),
)

people = sa.Table(
    "people",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("full_name", sa.String(length=200), nullable=False),
    sa.Column("preferred_name", sa.String(length=120)),
    sa.Column("first_name", sa.String(length=100)),
    sa.Column("last_name", sa.String(length=100)),
    sa.Column("email", sa.String(length=254)),
    sa.Column("phone", sa.String(length=50)),
    sa.Column("birthday", sa.String(length=10)),
    sa.Column("birthday_lunar", sa.String(length=10)),
    sa.Column("anniversary_date", sa.String(length=10)),
    sa.Column("anniversary_lunar", sa.String(length=10)),
    sa.Column("death_date", sa.String(length=10)),
    sa.Column("death_lunar", sa.String(length=10)),
    sa.Column("date_reminders_enabled", sa.Boolean, nullable=False, server_default=sa.true()),
    sa.Column("pronouns", sa.String(length=60)),
    sa.Column("relationship", sa.String(length=100)),
    sa.Column("organization", sa.String(length=160)),
    sa.Column("job_title", sa.String(length=160)),
    sa.Column("address", sa.Text),
    sa.Column("avatar_url", sa.String(length=1000)),
    sa.Column("website_url", sa.String(length=1000)),
    sa.Column("notes", sa.Text),
    sa.Column("page_content_json", sa.Text, nullable=False, server_default="[]"),
    sa.Column("tags_json", sa.Text, nullable=False, server_default="[]"),
    sa.Column("archived_at", sa.String(length=35)),
    sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
)

people_custom_fields = sa.Table(
    "people_custom_fields",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("name", sa.String(length=120), nullable=False),
    sa.Column("field_key", sa.String(length=80), nullable=False),
    sa.Column("field_type", sa.String(length=30), nullable=False),
    sa.Column("config_json", sa.Text, nullable=False, server_default="{}"),
    sa.Column("position", sa.Integer, nullable=False, server_default="0"),
    sa.Column("archived_at", sa.String(length=35)),
    sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    sa.CheckConstraint("field_type IN ('text', 'number', 'date', 'datetime', 'checkbox', 'select', 'multi_select', 'person', 'currency', 'url')", name="ck_people_custom_fields_type"),
    sa.UniqueConstraint("field_key", name="uq_people_custom_fields_key"),
)

people_custom_field_values = sa.Table(
    "people_custom_field_values",
    metadata,
    sa.Column("person_id", sa.Integer, sa.ForeignKey("people.id", ondelete="CASCADE"), nullable=False),
    sa.Column("field_id", sa.Integer, sa.ForeignKey("people_custom_fields.id", ondelete="CASCADE"), nullable=False),
    sa.Column("value_json", sa.Text, nullable=False, server_default="null"),
    sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    sa.PrimaryKeyConstraint("person_id", "field_id"),
)

person_entity_links = sa.Table(
    "person_entity_links",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("person_id", sa.Integer, sa.ForeignKey("people.id", ondelete="CASCADE"), nullable=False),
    sa.Column("entity_type", sa.String(length=50), nullable=False),
    sa.Column("entity_id", sa.Integer, nullable=False),
    sa.Column("relationship", sa.String(length=80), nullable=False),
    sa.Column("metadata_json", sa.Text, nullable=False, server_default="{}"),
    sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    sa.UniqueConstraint("person_id", "entity_type", "entity_id", "relationship", name="uq_person_entity_link"),
)

companies = sa.Table(
    "companies", metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("name", sa.String(length=200), nullable=False),
    sa.Column("legal_name", sa.String(length=240)),
    sa.Column("company_type", sa.String(length=80)),
    sa.Column("industry", sa.String(length=160)),
    sa.Column("status", sa.String(length=30), nullable=False, server_default="active"),
    sa.Column("website_url", sa.String(length=1000)),
    sa.Column("email", sa.String(length=254)),
    sa.Column("phone", sa.String(length=50)),
    sa.Column("tax_id", sa.String(length=100)),
    sa.Column("registration_number", sa.String(length=100)),
    sa.Column("country", sa.String(length=100)),
    sa.Column("address", sa.Text),
    sa.Column("employee_count", sa.Integer),
    sa.Column("description", sa.Text),
    sa.Column("notes", sa.Text),
    sa.Column("tags_json", sa.Text, nullable=False, server_default="[]"),
    sa.Column("archived_at", sa.String(length=35)),
    sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    sa.CheckConstraint("status IN ('prospect', 'active', 'inactive', 'former')", name="ck_companies_status"),
    sa.CheckConstraint("employee_count IS NULL OR employee_count >= 0", name="ck_companies_employee_count"),
)

company_people = sa.Table(
    "company_people", metadata,
    sa.Column("company_id", sa.Integer, sa.ForeignKey("companies.id", ondelete="CASCADE"), nullable=False),
    sa.Column("person_id", sa.Integer, sa.ForeignKey("people.id", ondelete="CASCADE"), nullable=False),
    sa.Column("role", sa.String(length=160), nullable=False, server_default="member"),
    sa.Column("department", sa.String(length=160)),
    sa.Column("is_primary", sa.Boolean, nullable=False, server_default=sa.false()),
    sa.Column("start_date", sa.String(length=10)),
    sa.Column("end_date", sa.String(length=10)),
    sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    sa.PrimaryKeyConstraint("company_id", "person_id"),
)

projects = sa.Table(
    "projects", metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("name", sa.String(length=240), nullable=False),
    sa.Column("code", sa.String(length=80)),
    sa.Column("description", sa.Text),
    sa.Column("status", sa.String(length=30), nullable=False, server_default="planned"),
    sa.Column("priority", sa.String(length=20), nullable=False, server_default="medium"),
    sa.Column("company_id", sa.Integer, sa.ForeignKey("companies.id", ondelete="SET NULL")),
    sa.Column("owner_person_id", sa.Integer, sa.ForeignKey("people.id", ondelete="SET NULL")),
    sa.Column("start_date", sa.String(length=10)),
    sa.Column("due_date", sa.String(length=10)),
    sa.Column("completed_at", sa.String(length=35)),
    sa.Column("budget_amount", sa.Numeric(14, 2)),
    sa.Column("budget_currency", sa.String(length=3), nullable=False, server_default="AUD"),
    sa.Column("progress_percent", sa.Integer, nullable=False, server_default="0"),
    sa.Column("repository_url", sa.String(length=1000)),
    sa.Column("document_url", sa.String(length=1000)),
    sa.Column("notes", sa.Text),
    sa.Column("tags_json", sa.Text, nullable=False, server_default="[]"),
    sa.Column("archived_at", sa.String(length=35)),
    sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    sa.CheckConstraint("status IN ('idea', 'planned', 'active', 'on_hold', 'completed', 'cancelled')", name="ck_projects_status"),
    sa.CheckConstraint("priority IN ('urgent', 'high', 'medium', 'low', 'none')", name="ck_projects_priority"),
    sa.CheckConstraint("progress_percent >= 0 AND progress_percent <= 100", name="ck_projects_progress"),
    sa.CheckConstraint("budget_amount IS NULL OR budget_amount >= 0", name="ck_projects_budget"),
)

project_people = sa.Table(
    "project_people", metadata,
    sa.Column("project_id", sa.Integer, sa.ForeignKey("projects.id", ondelete="CASCADE"), nullable=False),
    sa.Column("person_id", sa.Integer, sa.ForeignKey("people.id", ondelete="CASCADE"), nullable=False),
    sa.Column("role", sa.String(length=160), nullable=False, server_default="member"),
    sa.Column("is_primary", sa.Boolean, nullable=False, server_default=sa.false()),
    sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    sa.PrimaryKeyConstraint("project_id", "person_id"),
)

entity_custom_fields = sa.Table(
    "entity_custom_fields", metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("entity_type", sa.String(length=30), nullable=False),
    sa.Column("name", sa.String(length=120), nullable=False),
    sa.Column("field_key", sa.String(length=80), nullable=False),
    sa.Column("field_type", sa.String(length=30), nullable=False),
    sa.Column("config_json", sa.Text, nullable=False, server_default="{}"),
    sa.Column("position", sa.Integer, nullable=False, server_default="0"),
    sa.Column("archived_at", sa.String(length=35)),
    sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    sa.CheckConstraint("entity_type IN ('company', 'project')", name="ck_entity_custom_fields_entity_type"),
    sa.CheckConstraint("field_type IN ('text', 'number', 'date', 'datetime', 'checkbox', 'select', 'multi_select', 'person', 'currency', 'url')", name="ck_entity_custom_fields_type"),
    sa.UniqueConstraint("entity_type", "field_key", name="uq_entity_custom_fields_key"),
)

entity_custom_field_values = sa.Table(
    "entity_custom_field_values", metadata,
    sa.Column("entity_type", sa.String(length=30), nullable=False),
    sa.Column("entity_id", sa.Integer, nullable=False),
    sa.Column("field_id", sa.Integer, sa.ForeignKey("entity_custom_fields.id", ondelete="CASCADE"), nullable=False),
    sa.Column("value_json", sa.Text, nullable=False, server_default="null"),
    sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    sa.PrimaryKeyConstraint("entity_type", "entity_id", "field_id"),
)

tasks = sa.Table(
    "tasks",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("title", sa.String(length=240), nullable=False),
    sa.Column("description", sa.Text),
    sa.Column("status", sa.String(length=30), nullable=False, server_default="inbox"),
    sa.Column("priority", sa.String(length=20), nullable=False, server_default="medium"),
    sa.Column("project", sa.String(length=120)),
    sa.Column("project_id", sa.Integer, sa.ForeignKey("projects.id", ondelete="SET NULL")),
    sa.Column("owner", sa.String(length=160)),
    sa.Column("owner_person_id", sa.Integer, sa.ForeignKey("people.id", ondelete="SET NULL")),
    sa.Column("planned_date", sa.String(length=10)),
    sa.Column("planned_start_at", sa.String(length=35)),
    sa.Column("due_at", sa.String(length=35)),
    sa.Column("completed_at", sa.String(length=35)),
    sa.Column("estimated_minutes", sa.Integer),
    sa.Column("actual_minutes", sa.Integer),
    sa.Column("progress_percent", sa.Integer, nullable=False, server_default="0"),
    sa.Column("recurrence_rule", sa.String(length=240)),
    sa.Column("parent_task_id", sa.Integer, sa.ForeignKey("tasks.id", ondelete="SET NULL")),
    sa.Column("blocked_reason", sa.Text),
    sa.Column("tags_json", sa.Text, nullable=False, server_default="[]"),
    sa.Column("sort_order", sa.Integer, nullable=False, server_default="0"),
    sa.Column("archived_at", sa.String(length=35)),
    sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    sa.CheckConstraint("status IN ('inbox', 'planned', 'in_progress', 'blocked', 'waiting', 'done', 'cancelled')", name="ck_tasks_status"),
    sa.CheckConstraint("priority IN ('urgent', 'high', 'medium', 'low', 'none')", name="ck_tasks_priority"),
    sa.CheckConstraint("progress_percent >= 0 AND progress_percent <= 100", name="ck_tasks_progress"),
    sa.CheckConstraint("estimated_minutes IS NULL OR estimated_minutes >= 0", name="ck_tasks_estimated_minutes"),
    sa.CheckConstraint("actual_minutes IS NULL OR actual_minutes >= 0", name="ck_tasks_actual_minutes"),
)

task_checklist_items = sa.Table(
    "task_checklist_items",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("task_id", sa.Integer, sa.ForeignKey("tasks.id", ondelete="CASCADE"), nullable=False),
    sa.Column("title", sa.String(length=240), nullable=False),
    sa.Column("is_done", sa.Boolean, nullable=False, server_default=sa.false()),
    sa.Column("position", sa.Integer, nullable=False, server_default="0"),
    sa.Column("completed_at", sa.String(length=35)),
    sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
)

task_custom_fields = sa.Table(
    "task_custom_fields",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("name", sa.String(length=120), nullable=False),
    sa.Column("field_key", sa.String(length=80), nullable=False),
    sa.Column("field_type", sa.String(length=30), nullable=False),
    sa.Column("config_json", sa.Text, nullable=False, server_default="{}"),
    sa.Column("is_required", sa.Boolean, nullable=False, server_default=sa.false()),
    sa.Column("position", sa.Integer, nullable=False, server_default="0"),
    sa.Column("archived_at", sa.String(length=35)),
    sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    sa.CheckConstraint("field_type IN ('text', 'number', 'date', 'datetime', 'checkbox', 'select', 'multi_select', 'person', 'currency', 'url')", name="ck_task_custom_fields_type"),
    sa.UniqueConstraint("field_key", name="uq_task_custom_fields_key"),
)

task_custom_field_values = sa.Table(
    "task_custom_field_values",
    metadata,
    sa.Column("task_id", sa.Integer, sa.ForeignKey("tasks.id", ondelete="CASCADE"), nullable=False),
    sa.Column("field_id", sa.Integer, sa.ForeignKey("task_custom_fields.id", ondelete="CASCADE"), nullable=False),
    sa.Column("value_json", sa.Text, nullable=False, server_default="null"),
    sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    sa.PrimaryKeyConstraint("task_id", "field_id"),
)

task_activities = sa.Table(
    "task_activities",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("task_id", sa.Integer, sa.ForeignKey("tasks.id", ondelete="CASCADE"), nullable=False),
    sa.Column("action", sa.String(length=40), nullable=False),
    sa.Column("field_name", sa.String(length=80)),
    sa.Column("before_json", sa.Text),
    sa.Column("after_json", sa.Text),
    sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
)

food_ingredients = sa.Table(
    "food_ingredients", metadata,
    sa.Column("id", sa.Integer, primary_key=True), sa.Column("name", sa.String(160), nullable=False),
    sa.Column("category", sa.String(80)), sa.Column("unit", sa.String(20), nullable=False, server_default="g"),
    sa.Column("calories_per_100g", sa.Numeric(10, 2), nullable=False, server_default="0"),
    sa.Column("protein_per_100g", sa.Numeric(10, 2), nullable=False, server_default="0"),
    sa.Column("carbs_per_100g", sa.Numeric(10, 2), nullable=False, server_default="0"),
    sa.Column("fat_per_100g", sa.Numeric(10, 2), nullable=False, server_default="0"), sa.Column("notes", sa.Text),
    sa.Column("archived_at", sa.String(35)), sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP")),
    sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP")),
)

food_recipes = sa.Table(
    "food_recipes", metadata,
    sa.Column("id", sa.Integer, primary_key=True), sa.Column("name", sa.String(200), nullable=False), sa.Column("image_url", sa.String(1000)),
    sa.Column("description", sa.Text), sa.Column("cuisine", sa.String(80)), sa.Column("meal_type", sa.String(80)),
    sa.Column("servings", sa.Integer, nullable=False, server_default="1"), sa.Column("prep_minutes", sa.Integer),
    sa.Column("cook_minutes", sa.Integer), sa.Column("instructions", sa.Text), sa.Column("tags_json", sa.Text, nullable=False, server_default="[]"),
    sa.Column("archived_at", sa.String(35)), sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP")),
    sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP")),
)

food_recipe_ingredients = sa.Table(
    "food_recipe_ingredients", metadata,
    sa.Column("recipe_id", sa.Integer, sa.ForeignKey("food_recipes.id", ondelete="CASCADE"), primary_key=True),
    sa.Column("ingredient_id", sa.Integer, sa.ForeignKey("food_ingredients.id", ondelete="RESTRICT"), primary_key=True),
    sa.Column("quantity", sa.Numeric(10, 2), nullable=False), sa.Column("unit", sa.String(20), nullable=False, server_default="g"),
    sa.Column("is_optional", sa.Boolean, nullable=False, server_default=sa.false()), sa.Column("note", sa.Text),
)
