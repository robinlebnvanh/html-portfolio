"""Add company and project relationship hubs.

Revision ID: 0015_projects_companies
Revises: 0014_people_directory
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0015_projects_companies"
down_revision: Union[str, Sequence[str], None] = "0014_people_directory"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

FIELD_TYPE_CHECK = "field_type IN ('text', 'number', 'date', 'datetime', 'checkbox', 'select', 'multi_select', 'person', 'currency', 'url')"


def upgrade() -> None:
    op.create_table(
        "companies",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("name", sa.String(200), nullable=False),
        sa.Column("legal_name", sa.String(240)), sa.Column("company_type", sa.String(80)),
        sa.Column("industry", sa.String(160)), sa.Column("status", sa.String(30), nullable=False, server_default="active"),
        sa.Column("website_url", sa.String(1000)), sa.Column("email", sa.String(254)), sa.Column("phone", sa.String(50)),
        sa.Column("tax_id", sa.String(100)), sa.Column("registration_number", sa.String(100)),
        sa.Column("country", sa.String(100)), sa.Column("address", sa.Text()), sa.Column("employee_count", sa.Integer()),
        sa.Column("description", sa.Text()), sa.Column("notes", sa.Text()),
        sa.Column("tags_json", sa.Text(), nullable=False, server_default="[]"), sa.Column("archived_at", sa.String(35)),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
        sa.CheckConstraint("status IN ('prospect', 'active', 'inactive', 'former')", name="ck_companies_status"),
        sa.CheckConstraint("employee_count IS NULL OR employee_count >= 0", name="ck_companies_employee_count"),
    )
    op.create_index("ix_companies_name", "companies", ["name"])
    op.create_table(
        "company_people",
        sa.Column("company_id", sa.Integer(), sa.ForeignKey("companies.id", ondelete="CASCADE"), nullable=False),
        sa.Column("person_id", sa.Integer(), sa.ForeignKey("people.id", ondelete="CASCADE"), nullable=False),
        sa.Column("role", sa.String(160), nullable=False, server_default="member"), sa.Column("department", sa.String(160)),
        sa.Column("is_primary", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("start_date", sa.String(10)), sa.Column("end_date", sa.String(10)),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
        sa.PrimaryKeyConstraint("company_id", "person_id"),
    )
    op.create_table(
        "projects",
        sa.Column("id", sa.Integer(), primary_key=True), sa.Column("name", sa.String(240), nullable=False),
        sa.Column("code", sa.String(80)), sa.Column("description", sa.Text()),
        sa.Column("status", sa.String(30), nullable=False, server_default="planned"),
        sa.Column("priority", sa.String(20), nullable=False, server_default="medium"),
        sa.Column("company_id", sa.Integer(), sa.ForeignKey("companies.id", ondelete="SET NULL")),
        sa.Column("owner_person_id", sa.Integer(), sa.ForeignKey("people.id", ondelete="SET NULL")),
        sa.Column("start_date", sa.String(10)), sa.Column("due_date", sa.String(10)), sa.Column("completed_at", sa.String(35)),
        sa.Column("budget_amount", sa.Numeric(14, 2)), sa.Column("budget_currency", sa.String(3), nullable=False, server_default="AUD"),
        sa.Column("progress_percent", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("repository_url", sa.String(1000)), sa.Column("document_url", sa.String(1000)),
        sa.Column("notes", sa.Text()), sa.Column("tags_json", sa.Text(), nullable=False, server_default="[]"),
        sa.Column("archived_at", sa.String(35)),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
        sa.CheckConstraint("status IN ('idea', 'planned', 'active', 'on_hold', 'completed', 'cancelled')", name="ck_projects_status"),
        sa.CheckConstraint("priority IN ('urgent', 'high', 'medium', 'low', 'none')", name="ck_projects_priority"),
        sa.CheckConstraint("progress_percent BETWEEN 0 AND 100", name="ck_projects_progress"),
        sa.CheckConstraint("budget_amount IS NULL OR budget_amount >= 0", name="ck_projects_budget"),
    )
    op.create_index("ix_projects_company_id", "projects", ["company_id"])
    op.create_index("ix_projects_owner_person_id", "projects", ["owner_person_id"])
    op.create_table(
        "project_people",
        sa.Column("project_id", sa.Integer(), sa.ForeignKey("projects.id", ondelete="CASCADE"), nullable=False),
        sa.Column("person_id", sa.Integer(), sa.ForeignKey("people.id", ondelete="CASCADE"), nullable=False),
        sa.Column("role", sa.String(160), nullable=False, server_default="member"),
        sa.Column("is_primary", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
        sa.PrimaryKeyConstraint("project_id", "person_id"),
    )
    op.create_table(
        "entity_custom_fields",
        sa.Column("id", sa.Integer(), primary_key=True), sa.Column("entity_type", sa.String(30), nullable=False),
        sa.Column("name", sa.String(120), nullable=False), sa.Column("field_key", sa.String(80), nullable=False),
        sa.Column("field_type", sa.String(30), nullable=False), sa.Column("config_json", sa.Text(), nullable=False, server_default="{}"),
        sa.Column("position", sa.Integer(), nullable=False, server_default="0"), sa.Column("archived_at", sa.String(35)),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
        sa.CheckConstraint("entity_type IN ('company', 'project')", name="ck_entity_custom_fields_entity_type"),
        sa.CheckConstraint(FIELD_TYPE_CHECK, name="ck_entity_custom_fields_type"),
        sa.UniqueConstraint("entity_type", "field_key", name="uq_entity_custom_fields_key"),
    )
    op.create_table(
        "entity_custom_field_values",
        sa.Column("entity_type", sa.String(30), nullable=False), sa.Column("entity_id", sa.Integer(), nullable=False),
        sa.Column("field_id", sa.Integer(), sa.ForeignKey("entity_custom_fields.id", ondelete="CASCADE"), nullable=False),
        sa.Column("value_json", sa.Text(), nullable=False, server_default="null"),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
        sa.PrimaryKeyConstraint("entity_type", "entity_id", "field_id"),
    )
    with op.batch_alter_table("tasks") as batch:
        batch.add_column(sa.Column("project_id", sa.Integer(), nullable=True))
        batch.create_foreign_key("fk_tasks_project", "projects", ["project_id"], ["id"], ondelete="SET NULL")
        batch.create_index("ix_tasks_project_id", ["project_id"])


def downgrade() -> None:
    with op.batch_alter_table("tasks") as batch:
        batch.drop_index("ix_tasks_project_id")
        batch.drop_constraint("fk_tasks_project", type_="foreignkey")
        batch.drop_column("project_id")
    op.drop_table("entity_custom_field_values")
    op.drop_table("entity_custom_fields")
    op.drop_table("project_people")
    op.drop_index("ix_projects_owner_person_id", table_name="projects")
    op.drop_index("ix_projects_company_id", table_name="projects")
    op.drop_table("projects")
    op.drop_table("company_people")
    op.drop_index("ix_companies_name", table_name="companies")
    op.drop_table("companies")
