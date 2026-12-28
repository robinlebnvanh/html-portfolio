"""Add People directory and extensible entity relationships.

Revision ID: 0014_people_directory
Revises: 0013_daily_tasks
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0014_people_directory"
down_revision: Union[str, Sequence[str], None] = "0013_daily_tasks"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


FIELD_TYPE_CHECK = "field_type IN ('text', 'number', 'date', 'datetime', 'checkbox', 'select', 'multi_select', 'person', 'currency', 'url')"


def upgrade() -> None:
    op.create_table(
        "people",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("full_name", sa.String(length=200), nullable=False),
        sa.Column("preferred_name", sa.String(length=120)),
        sa.Column("first_name", sa.String(length=100)),
        sa.Column("last_name", sa.String(length=100)),
        sa.Column("email", sa.String(length=254)),
        sa.Column("phone", sa.String(length=50)),
        sa.Column("birthday", sa.String(length=10)),
        sa.Column("pronouns", sa.String(length=60)),
        sa.Column("relationship", sa.String(length=100)),
        sa.Column("organization", sa.String(length=160)),
        sa.Column("job_title", sa.String(length=160)),
        sa.Column("address", sa.Text()),
        sa.Column("avatar_url", sa.String(length=1000)),
        sa.Column("website_url", sa.String(length=1000)),
        sa.Column("notes", sa.Text()),
        sa.Column("tags_json", sa.Text(), nullable=False, server_default="[]"),
        sa.Column("archived_at", sa.String(length=35)),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    )
    op.create_index("ix_people_full_name", "people", ["full_name"])
    op.create_table(
        "people_custom_fields",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("field_key", sa.String(length=80), nullable=False),
        sa.Column("field_type", sa.String(length=30), nullable=False),
        sa.Column("config_json", sa.Text(), nullable=False, server_default="{}"),
        sa.Column("position", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("archived_at", sa.String(length=35)),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
        sa.CheckConstraint(FIELD_TYPE_CHECK, name="ck_people_custom_fields_type"),
        sa.UniqueConstraint("field_key", name="uq_people_custom_fields_key"),
    )
    op.create_table(
        "people_custom_field_values",
        sa.Column("person_id", sa.Integer(), sa.ForeignKey("people.id", ondelete="CASCADE"), nullable=False),
        sa.Column("field_id", sa.Integer(), sa.ForeignKey("people_custom_fields.id", ondelete="CASCADE"), nullable=False),
        sa.Column("value_json", sa.Text(), nullable=False, server_default="null"),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
        sa.PrimaryKeyConstraint("person_id", "field_id"),
    )
    op.create_table(
        "person_entity_links",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("person_id", sa.Integer(), sa.ForeignKey("people.id", ondelete="CASCADE"), nullable=False),
        sa.Column("entity_type", sa.String(length=50), nullable=False),
        sa.Column("entity_id", sa.Integer(), nullable=False),
        sa.Column("relationship", sa.String(length=80), nullable=False),
        sa.Column("metadata_json", sa.Text(), nullable=False, server_default="{}"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
        sa.UniqueConstraint("person_id", "entity_type", "entity_id", "relationship", name="uq_person_entity_link"),
    )
    op.create_index("ix_person_entity_links_person", "person_entity_links", ["person_id", "entity_type"])
    with op.batch_alter_table("tasks") as batch:
        batch.add_column(sa.Column("owner_person_id", sa.Integer(), nullable=True))
        batch.create_foreign_key("fk_tasks_owner_person", "people", ["owner_person_id"], ["id"], ondelete="SET NULL")
        batch.create_index("ix_tasks_owner_person_id", ["owner_person_id"])


def downgrade() -> None:
    with op.batch_alter_table("tasks") as batch:
        batch.drop_index("ix_tasks_owner_person_id")
        batch.drop_constraint("fk_tasks_owner_person", type_="foreignkey")
        batch.drop_column("owner_person_id")
    op.drop_index("ix_person_entity_links_person", table_name="person_entity_links")
    op.drop_table("person_entity_links")
    op.drop_table("people_custom_field_values")
    op.drop_table("people_custom_fields")
    op.drop_index("ix_people_full_name", table_name="people")
    op.drop_table("people")
