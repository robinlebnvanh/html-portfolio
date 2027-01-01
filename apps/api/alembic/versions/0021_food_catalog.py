"""Add recipes, ingredients, nutrition, and two-way matching."""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0021_food_catalog"
down_revision: Union[str, Sequence[str], None] = "0020_money_loans"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "food_ingredients",
        sa.Column("id", sa.Integer(), primary_key=True), sa.Column("name", sa.String(160), nullable=False),
        sa.Column("category", sa.String(80)), sa.Column("unit", sa.String(20), nullable=False, server_default="g"),
        sa.Column("calories_per_100g", sa.Numeric(10, 2), nullable=False, server_default="0"),
        sa.Column("protein_per_100g", sa.Numeric(10, 2), nullable=False, server_default="0"),
        sa.Column("carbs_per_100g", sa.Numeric(10, 2), nullable=False, server_default="0"),
        sa.Column("fat_per_100g", sa.Numeric(10, 2), nullable=False, server_default="0"),
        sa.Column("notes", sa.Text()), sa.Column("archived_at", sa.String(35)),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    )
    op.create_index("ix_food_ingredients_name", "food_ingredients", ["name"])
    op.create_table(
        "food_recipes",
        sa.Column("id", sa.Integer(), primary_key=True), sa.Column("name", sa.String(200), nullable=False),
        sa.Column("description", sa.Text()), sa.Column("cuisine", sa.String(80)), sa.Column("meal_type", sa.String(80)),
        sa.Column("servings", sa.Integer(), nullable=False, server_default="1"), sa.Column("prep_minutes", sa.Integer()),
        sa.Column("cook_minutes", sa.Integer()), sa.Column("instructions", sa.Text()),
        sa.Column("tags_json", sa.Text(), nullable=False, server_default="[]"), sa.Column("archived_at", sa.String(35)),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    )
    op.create_index("ix_food_recipes_name", "food_recipes", ["name"])
    op.create_table(
        "food_recipe_ingredients",
        sa.Column("recipe_id", sa.Integer(), sa.ForeignKey("food_recipes.id", ondelete="CASCADE"), nullable=False),
        sa.Column("ingredient_id", sa.Integer(), sa.ForeignKey("food_ingredients.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("quantity", sa.Numeric(10, 2), nullable=False), sa.Column("unit", sa.String(20), nullable=False, server_default="g"),
        sa.Column("is_optional", sa.Boolean(), nullable=False, server_default=sa.false()), sa.Column("note", sa.Text()),
        sa.PrimaryKeyConstraint("recipe_id", "ingredient_id"),
    )
    op.create_index("ix_food_recipe_ingredients_ingredient", "food_recipe_ingredients", ["ingredient_id"])


def downgrade() -> None:
    op.drop_index("ix_food_recipe_ingredients_ingredient", table_name="food_recipe_ingredients")
    op.drop_table("food_recipe_ingredients")
    op.drop_index("ix_food_recipes_name", table_name="food_recipes")
    op.drop_table("food_recipes")
    op.drop_index("ix_food_ingredients_name", table_name="food_ingredients")
    op.drop_table("food_ingredients")
