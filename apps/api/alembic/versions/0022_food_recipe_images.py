"""Add optional menu image URLs to food recipes."""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0022_food_recipe_images"
down_revision: Union[str, Sequence[str], None] = "0021_food_catalog"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("food_recipes") as batch:
        batch.add_column(sa.Column("image_url", sa.String(1000)))


def downgrade() -> None:
    with op.batch_alter_table("food_recipes") as batch:
        batch.drop_column("image_url")
