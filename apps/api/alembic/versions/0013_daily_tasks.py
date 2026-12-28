"""Add extensible daily task management.

Revision ID: 0013_daily_tasks
Revises: 0012_weekly_payments
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0013_daily_tasks"
down_revision: Union[str, Sequence[str], None] = "0012_weekly_payments"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "tasks",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("title", sa.String(length=240), nullable=False),
        sa.Column("description", sa.Text()),
        sa.Column("status", sa.String(length=30), nullable=False, server_default="inbox"),
        sa.Column("priority", sa.String(length=20), nullable=False, server_default="medium"),
        sa.Column("project", sa.String(length=120)),
        sa.Column("owner", sa.String(length=160)),
        sa.Column("planned_date", sa.String(length=10)),
        sa.Column("planned_start_at", sa.String(length=35)),
        sa.Column("due_at", sa.String(length=35)),
        sa.Column("completed_at", sa.String(length=35)),
        sa.Column("estimated_minutes", sa.Integer()),
        sa.Column("actual_minutes", sa.Integer()),
        sa.Column("progress_percent", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("recurrence_rule", sa.String(length=240)),
        sa.Column("parent_task_id", sa.Integer(), sa.ForeignKey("tasks.id", ondelete="SET NULL")),
        sa.Column("blocked_reason", sa.Text()),
        sa.Column("tags_json", sa.Text(), nullable=False, server_default="[]"),
        sa.Column("sort_order", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("archived_at", sa.String(length=35)),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
        sa.CheckConstraint("status IN ('inbox', 'planned', 'in_progress', 'blocked', 'waiting', 'done', 'cancelled')", name="ck_tasks_status"),
        sa.CheckConstraint("priority IN ('urgent', 'high', 'medium', 'low', 'none')", name="ck_tasks_priority"),
        sa.CheckConstraint("progress_percent BETWEEN 0 AND 100", name="ck_tasks_progress"),
        sa.CheckConstraint("estimated_minutes IS NULL OR estimated_minutes >= 0", name="ck_tasks_estimated_minutes"),
        sa.CheckConstraint("actual_minutes IS NULL OR actual_minutes >= 0", name="ck_tasks_actual_minutes"),
    )
    op.create_index("ix_tasks_planned_date", "tasks", ["planned_date"])
    op.create_index("ix_tasks_due_at", "tasks", ["due_at"])
    op.create_index("ix_tasks_status", "tasks", ["status"])
    op.create_table(
        "task_checklist_items",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("task_id", sa.Integer(), sa.ForeignKey("tasks.id", ondelete="CASCADE"), nullable=False),
        sa.Column("title", sa.String(length=240), nullable=False),
        sa.Column("is_done", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("position", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("completed_at", sa.String(length=35)),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    )
    op.create_table(
        "task_custom_fields",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("field_key", sa.String(length=80), nullable=False),
        sa.Column("field_type", sa.String(length=30), nullable=False),
        sa.Column("config_json", sa.Text(), nullable=False, server_default="{}"),
        sa.Column("is_required", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("position", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("archived_at", sa.String(length=35)),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
        sa.CheckConstraint("field_type IN ('text', 'number', 'date', 'datetime', 'checkbox', 'select', 'multi_select', 'person', 'currency', 'url')", name="ck_task_custom_fields_type"),
        sa.UniqueConstraint("field_key", name="uq_task_custom_fields_key"),
    )
    op.create_table(
        "task_custom_field_values",
        sa.Column("task_id", sa.Integer(), sa.ForeignKey("tasks.id", ondelete="CASCADE"), nullable=False),
        sa.Column("field_id", sa.Integer(), sa.ForeignKey("task_custom_fields.id", ondelete="CASCADE"), nullable=False),
        sa.Column("value_json", sa.Text(), nullable=False, server_default="null"),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
        sa.PrimaryKeyConstraint("task_id", "field_id"),
    )
    op.create_table(
        "task_activities",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("task_id", sa.Integer(), sa.ForeignKey("tasks.id", ondelete="CASCADE"), nullable=False),
        sa.Column("action", sa.String(length=40), nullable=False),
        sa.Column("field_name", sa.String(length=80)),
        sa.Column("before_json", sa.Text()),
        sa.Column("after_json", sa.Text()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    )


def downgrade() -> None:
    op.drop_table("task_activities")
    op.drop_table("task_custom_field_values")
    op.drop_table("task_custom_fields")
    op.drop_table("task_checklist_items")
    op.drop_index("ix_tasks_status", table_name="tasks")
    op.drop_index("ix_tasks_due_at", table_name="tasks")
    op.drop_index("ix_tasks_planned_date", table_name="tasks")
    op.drop_table("tasks")
