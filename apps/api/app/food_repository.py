"""Recipe and ingredient persistence with nutrition rollups and pantry matching."""

from __future__ import annotations

import json
from decimal import Decimal
from typing import Any

from sqlalchemy import delete, insert, select, update
from sqlalchemy.orm import Session

from app.sqlalchemy_tables import food_ingredients, food_recipe_ingredients, food_recipes


def _num(value: Any) -> float:
    return round(float(value or 0), 2)


def _ingredient(row: Any) -> dict[str, Any]:
    return {"id": row["id"], "name": row["name"], "category": row["category"], "unit": row["unit"],
            "calories_per_100g": _num(row["calories_per_100g"]), "protein_per_100g": _num(row["protein_per_100g"]),
            "carbs_per_100g": _num(row["carbs_per_100g"]), "fat_per_100g": _num(row["fat_per_100g"]), "notes": row["notes"]}


def _recipe(session: Session, row: Any) -> dict[str, Any]:
    links = session.execute(select(food_recipe_ingredients, food_ingredients).join(food_ingredients, food_ingredients.c.id == food_recipe_ingredients.c.ingredient_id).where(food_recipe_ingredients.c.recipe_id == row["id"]).order_by(food_ingredients.c.name)).mappings().all()
    ingredients = []
    nutrition = {"calories": 0.0, "protein": 0.0, "carbs": 0.0, "fat": 0.0}
    for link in links:
        ratio = float(link["quantity"] or 0) / 100
        nutrition["calories"] += _num(link["calories_per_100g"]) * ratio
        nutrition["protein"] += _num(link["protein_per_100g"]) * ratio
        nutrition["carbs"] += _num(link["carbs_per_100g"]) * ratio
        nutrition["fat"] += _num(link["fat_per_100g"]) * ratio
        ingredients.append({"id": link["ingredient_id"], "name": link["name"], "quantity": _num(link["quantity"]), "unit": link["unit"], "is_optional": bool(link["is_optional"]), "note": link["note"]})
    servings = max(int(row["servings"] or 1), 1)
    return {"id": row["id"], "name": row["name"], "image_url": row["image_url"], "description": row["description"], "cuisine": row["cuisine"], "meal_type": row["meal_type"], "servings": servings, "prep_minutes": row["prep_minutes"], "cook_minutes": row["cook_minutes"], "instructions": row["instructions"], "tags": json.loads(row["tags_json"] or "[]"), "ingredients": ingredients, "nutrition": {key: _num(value) for key, value in nutrition.items()}, "nutrition_per_serving": {key: _num(value / servings) for key, value in nutrition.items()}}


def list_food(session: Session, query: str | None = None, pantry_ids: list[int] | None = None) -> dict[str, Any]:
    ingredient_query = select(food_ingredients).where(food_ingredients.c.archived_at.is_(None)).order_by(food_ingredients.c.name)
    recipe_query = select(food_recipes).where(food_recipes.c.archived_at.is_(None)).order_by(food_recipes.c.name)
    if query:
        term = f"%{query.strip()}%"
        ingredient_query = ingredient_query.where(food_ingredients.c.name.ilike(term))
        recipe_query = recipe_query.where(food_recipes.c.name.ilike(term))
    ingredients = [_ingredient(row) for row in session.execute(ingredient_query).mappings()]
    recipes = [_recipe(session, row) for row in session.execute(recipe_query).mappings()]
    pantry = set(pantry_ids or [])
    for recipe in recipes:
        required = {item["id"] for item in recipe["ingredients"] if not item["is_optional"]}
        missing = required - pantry
        recipe["missing_ingredient_ids"] = sorted(missing)
        recipe["match_percent"] = 100 if not required else round((len(required & pantry) / len(required)) * 100)
        recipe["can_cook"] = not missing
    recipes.sort(key=lambda item: (-int(item["can_cook"]), len(item["missing_ingredient_ids"]), item["name"].lower())) if pantry else recipes
    return {"ingredients": ingredients, "recipes": recipes, "total_ingredients": len(ingredients), "total_recipes": len(recipes)}


def create_ingredient(session: Session, values: dict[str, Any]) -> dict[str, Any]:
    name = str(values.get("name", "")).strip()
    if not name: raise ValueError("ingredient name must not be blank")
    result = session.execute(insert(food_ingredients).values(name=name, category=values.get("category"), unit=values.get("unit") or "g", calories_per_100g=values.get("calories_per_100g", 0), protein_per_100g=values.get("protein_per_100g", 0), carbs_per_100g=values.get("carbs_per_100g", 0), fat_per_100g=values.get("fat_per_100g", 0), notes=values.get("notes")))
    session.commit()
    return _ingredient(session.execute(select(food_ingredients).where(food_ingredients.c.id == result.inserted_primary_key[0])).mappings().one())


def update_ingredient(session: Session, ingredient_id: int, values: dict[str, Any]) -> dict[str, Any] | None:
    if not session.execute(select(food_ingredients.c.id).where(food_ingredients.c.id == ingredient_id, food_ingredients.c.archived_at.is_(None))).first(): return None
    session.execute(update(food_ingredients).where(food_ingredients.c.id == ingredient_id).values(**{key: value for key, value in values.items() if key in {"name", "category", "unit", "calories_per_100g", "protein_per_100g", "carbs_per_100g", "fat_per_100g", "notes"}}))
    session.commit()
    return _ingredient(session.execute(select(food_ingredients).where(food_ingredients.c.id == ingredient_id)).mappings().one())


def create_recipe(session: Session, values: dict[str, Any]) -> dict[str, Any]:
    name = str(values.get("name", "")).strip()
    links = values.get("ingredients") or []
    if not name: raise ValueError("recipe name must not be blank")
    if not links: raise ValueError("recipe needs at least one ingredient")
    ingredient_ids = {int(item["ingredient_id"]) for item in links}
    existing = {row[0] for row in session.execute(select(food_ingredients.c.id).where(food_ingredients.c.id.in_(ingredient_ids), food_ingredients.c.archived_at.is_(None)))}
    if existing != ingredient_ids: raise ValueError("one or more ingredients do not exist")
    result = session.execute(insert(food_recipes).values(name=name, image_url=values.get("image_url"), description=values.get("description"), cuisine=values.get("cuisine"), meal_type=values.get("meal_type"), servings=values.get("servings", 1), prep_minutes=values.get("prep_minutes"), cook_minutes=values.get("cook_minutes"), instructions=values.get("instructions"), tags_json=json.dumps(values.get("tags") or [], ensure_ascii=False)))
    recipe_id = int(result.inserted_primary_key[0])
    session.execute(insert(food_recipe_ingredients), [{"recipe_id": recipe_id, "ingredient_id": int(item["ingredient_id"]), "quantity": item["quantity"], "unit": item.get("unit") or "g", "is_optional": bool(item.get("is_optional", False)), "note": item.get("note")} for item in links])
    session.commit()
    return _recipe(session, session.execute(select(food_recipes).where(food_recipes.c.id == recipe_id)).mappings().one())


def update_recipe(session: Session, recipe_id: int, values: dict[str, Any]) -> dict[str, Any] | None:
    existing = session.execute(select(food_recipes).where(food_recipes.c.id == recipe_id, food_recipes.c.archived_at.is_(None))).mappings().first()
    if not existing:
        return None
    links = values.get("ingredients")
    if links is not None:
        if not links:
            raise ValueError("recipe needs at least one ingredient")
        ingredient_ids = {int(item["ingredient_id"]) for item in links}
        valid_ids = {row[0] for row in session.execute(select(food_ingredients.c.id).where(food_ingredients.c.id.in_(ingredient_ids), food_ingredients.c.archived_at.is_(None)))}
        if valid_ids != ingredient_ids:
            raise ValueError("one or more ingredients do not exist")
    changes = {}
    for key in ("name", "image_url", "description", "cuisine", "meal_type", "servings", "prep_minutes", "cook_minutes", "instructions"):
        if key in values:
            changes[key] = values[key]
    if "tags" in values:
        changes["tags_json"] = json.dumps(values["tags"] or [], ensure_ascii=False)
    if changes:
        session.execute(update(food_recipes).where(food_recipes.c.id == recipe_id).values(**changes))
    if links is not None:
        session.execute(delete(food_recipe_ingredients).where(food_recipe_ingredients.c.recipe_id == recipe_id))
        session.execute(insert(food_recipe_ingredients), [{"recipe_id": recipe_id, "ingredient_id": int(item["ingredient_id"]), "quantity": item["quantity"], "unit": item.get("unit") or "g", "is_optional": bool(item.get("is_optional", False)), "note": item.get("note")} for item in links])
    session.commit()
    return _recipe(session, session.execute(select(food_recipes).where(food_recipes.c.id == recipe_id)).mappings().one())


def delete_recipe(session: Session, recipe_id: int) -> bool:
    result = session.execute(update(food_recipes).where(food_recipes.c.id == recipe_id, food_recipes.c.archived_at.is_(None)).values(archived_at="archived"))
    session.commit()
    return bool(result.rowcount)
