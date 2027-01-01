from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.food_repository import create_ingredient, create_recipe, list_food
from app.sqlalchemy_tables import metadata


def test_recipe_rolls_up_nutrition_and_matches_pantry() -> None:
    engine = create_engine("sqlite:///:memory:")
    metadata.create_all(engine)
    with Session(engine) as db:
        chicken = create_ingredient(db, {"name": "Chicken", "calories_per_100g": 165, "protein_per_100g": 31})
        rice = create_ingredient(db, {"name": "Rice", "calories_per_100g": 130, "carbs_per_100g": 28})
        recipe = create_recipe(db, {"name": "Chicken rice", "servings": 2, "ingredients": [{"ingredient_id": chicken["id"], "quantity": 200}, {"ingredient_id": rice["id"], "quantity": 300}]})

        assert recipe["nutrition_per_serving"]["calories"] == 360.0
        result = list_food(db, pantry_ids=[chicken["id"]])
        assert result["recipes"][0]["can_cook"] is False
        assert result["recipes"][0]["missing_ingredient_ids"] == [rice["id"]]
