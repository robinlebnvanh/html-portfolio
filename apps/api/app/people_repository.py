"""Persistence helpers for people profiles and cross-entity relationships."""

from __future__ import annotations

import json
import re
import unicodedata
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import and_, delete, desc, func, insert, or_, select, update
from sqlalchemy.orm import Session

from app.sqlalchemy_tables import (
    companies,
    people,
    people_custom_field_values,
    people_custom_fields,
    person_entity_links,
    projects,
    tasks,
)


VALID_FIELD_TYPES = {"text", "number", "date", "datetime", "checkbox", "select", "multi_select", "person", "currency", "url"}
PERSON_FIELDS = {
    "full_name", "preferred_name", "first_name", "last_name", "email", "phone",
    "birthday", "birthday_lunar", "anniversary_date", "anniversary_lunar", "death_date", "death_lunar",
    "date_reminders_enabled", "pronouns", "relationship", "organization", "job_title", "address",
    "avatar_url", "website_url", "notes", "page_content", "tags", "custom_values",
}


def _now() -> datetime:
    return datetime.now(UTC)


def _iso(value: Any) -> str | None:
    if value is None:
        return None
    return value.isoformat() if isinstance(value, datetime) else str(value)


def _json_load(value: Any, default: Any) -> Any:
    try:
        return json.loads(str(value)) if value is not None else default
    except (TypeError, ValueError):
        return default


def _optional(value: Any) -> Any:
    return value.strip() or None if isinstance(value, str) else value


def _field_key(name: str) -> str:
    ascii_name = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode("ascii")
    return re.sub(r"[^a-z0-9]+", "_", ascii_name.lower()).strip("_")[:80] or "field"


def _normalize(values: dict[str, Any], existing: dict[str, Any] | None = None) -> dict[str, Any]:
    merged = dict(existing or {})
    merged.update({key: value for key, value in values.items() if key in PERSON_FIELDS})
    full_name = str(merged.get("full_name") or "").strip()
    if not full_name:
        raise ValueError("full_name must not be blank")
    tags = merged.get("tags") or []
    if not isinstance(tags, list):
        raise ValueError("tags must be a list")
    return {
        "full_name": full_name,
        "preferred_name": _optional(merged.get("preferred_name")),
        "first_name": _optional(merged.get("first_name")),
        "last_name": _optional(merged.get("last_name")),
        "email": _optional(merged.get("email")),
        "phone": _optional(merged.get("phone")),
        "birthday": _optional(merged.get("birthday")),
        "birthday_lunar": _optional(merged.get("birthday_lunar")),
        "anniversary_date": _optional(merged.get("anniversary_date")),
        "anniversary_lunar": _optional(merged.get("anniversary_lunar")),
        "death_date": _optional(merged.get("death_date")),
        "death_lunar": _optional(merged.get("death_lunar")),
        "date_reminders_enabled": bool(merged.get("date_reminders_enabled", True)),
        "pronouns": _optional(merged.get("pronouns")),
        "relationship": _optional(merged.get("relationship")),
        "organization": _optional(merged.get("organization")),
        "job_title": _optional(merged.get("job_title")),
        "address": _optional(merged.get("address")),
        "avatar_url": _optional(merged.get("avatar_url")),
        "website_url": _optional(merged.get("website_url")),
        "notes": _optional(merged.get("notes")),
        "page_content_json": json.dumps(merged.get("page_content") or [], ensure_ascii=False),
        "tags_json": json.dumps([str(tag).strip() for tag in tags if str(tag).strip()], ensure_ascii=False),
    }


def _custom_values(session: Session, person_ids: list[int]) -> dict[int, dict[str, Any]]:
    result = {person_id: {} for person_id in person_ids}
    if not person_ids:
        return result
    rows = session.execute(
        select(people_custom_field_values.c.person_id, people_custom_fields.c.field_key, people_custom_field_values.c.value_json)
        .join(people_custom_fields, people_custom_fields.c.id == people_custom_field_values.c.field_id)
        .where(people_custom_field_values.c.person_id.in_(person_ids))
    ).mappings().all()
    for row in rows:
        result[int(row["person_id"])][str(row["field_key"])] = _json_load(row["value_json"], None)
    return result


def _related_items(session: Session, person_id: int) -> dict[str, list[dict[str, Any]]]:
    links = session.execute(
        select(person_entity_links).where(person_entity_links.c.person_id == person_id).order_by(desc(person_entity_links.c.created_at))
    ).mappings().all()
    grouped: dict[str, list[dict[str, Any]]] = {}
    for raw in links:
        link = dict(raw)
        item = {
            "link_id": link["id"], "entity_type": link["entity_type"], "entity_id": link["entity_id"],
            "relationship": link["relationship"], "metadata": _json_load(link["metadata_json"], {}),
            "created_at": _iso(link["created_at"]),
        }
        if link["entity_type"] == "task":
            task = session.execute(select(
                tasks.c.id, tasks.c.title, tasks.c.status, tasks.c.priority, tasks.c.project,
                tasks.c.planned_date, tasks.c.due_at, tasks.c.completed_at,
            ).where(and_(tasks.c.id == link["entity_id"], tasks.c.archived_at.is_(None)))).mappings().first()
            if not task:
                continue
            item.update(dict(task))
        elif link["entity_type"] == "project":
            project = session.execute(select(
                projects.c.id, projects.c.name, projects.c.code, projects.c.status,
                projects.c.priority, projects.c.start_date, projects.c.due_date,
            ).where(and_(projects.c.id == link["entity_id"], projects.c.archived_at.is_(None)))).mappings().first()
            if not project:
                continue
            item.update(dict(project))
        elif link["entity_type"] == "company":
            company = session.execute(select(
                companies.c.id, companies.c.name, companies.c.industry, companies.c.status,
                companies.c.website_url, companies.c.email,
            ).where(and_(companies.c.id == link["entity_id"], companies.c.archived_at.is_(None)))).mappings().first()
            if not company:
                continue
            item.update(dict(company))
        grouped.setdefault(str(link["entity_type"]), []).append(item)
    return grouped


def _serialize(session: Session, rows: list[dict[str, Any]], include_related: bool = False) -> list[dict[str, Any]]:
    ids = [int(row["id"]) for row in rows]
    customs = _custom_values(session, ids)
    counts = dict(session.execute(
        select(person_entity_links.c.person_id, func.count(person_entity_links.c.id))
        .where(person_entity_links.c.person_id.in_(ids)).group_by(person_entity_links.c.person_id)
    ).all()) if ids else {}
    output = []
    for row in rows:
        item = dict(row)
        item["display_name"] = item["preferred_name"] or item["full_name"]
        item["tags"] = _json_load(item.pop("tags_json"), [])
        item["page_content"] = _json_load(item.pop("page_content_json"), [])
        item["custom_values"] = customs.get(item["id"], {})
        item["related_count"] = int(counts.get(item["id"], 0))
        item["created_at"] = _iso(item["created_at"])
        item["updated_at"] = _iso(item["updated_at"])
        if include_related:
            item["related"] = _related_items(session, item["id"])
        output.append(item)
    return output


def get_person(session: Session, person_id: int, include_related: bool = True) -> dict[str, Any] | None:
    row = session.execute(select(people).where(people.c.id == person_id)).mappings().first()
    return _serialize(session, [dict(row)], include_related)[0] if row else None


def list_people(session: Session, search: str | None = None) -> dict[str, Any]:
    query = select(people).where(people.c.archived_at.is_(None))
    if search:
        term = f"%{search.strip()}%"
        query = query.where(or_(people.c.full_name.ilike(term), people.c.preferred_name.ilike(term), people.c.email.ilike(term), people.c.phone.ilike(term), people.c.organization.ilike(term)))
    rows = session.execute(query.order_by(people.c.full_name, people.c.id)).mappings().all()
    result = _serialize(session, [dict(row) for row in rows])
    return {"total": len(result), "people": result}


def _save_custom_values(session: Session, person_id: int, values: dict[str, Any]) -> None:
    if not values:
        return
    fields = session.execute(select(people_custom_fields.c.id, people_custom_fields.c.field_key).where(and_(
        people_custom_fields.c.field_key.in_(values.keys()), people_custom_fields.c.archived_at.is_(None),
    ))).mappings().all()
    by_key = {str(row["field_key"]): int(row["id"]) for row in fields}
    unknown = set(values) - set(by_key)
    if unknown:
        raise ValueError(f"unknown people custom field: {sorted(unknown)[0]}")
    for key, value in values.items():
        field_id = by_key[key]
        condition = and_(people_custom_field_values.c.person_id == person_id, people_custom_field_values.c.field_id == field_id)
        existing = session.execute(select(people_custom_field_values.c.person_id).where(condition)).first()
        payload = json.dumps(value, ensure_ascii=False)
        if existing:
            session.execute(update(people_custom_field_values).where(condition).values(value_json=payload, updated_at=_now()))
        else:
            session.execute(insert(people_custom_field_values).values(person_id=person_id, field_id=field_id, value_json=payload))


def create_person(session: Session, values: dict[str, Any]) -> dict[str, Any]:
    custom_values = dict(values.get("custom_values") or {})
    result = session.execute(insert(people).values(**_normalize(values)))
    person_id = int(result.inserted_primary_key[0])
    _save_custom_values(session, person_id, custom_values)
    session.commit()
    return get_person(session, person_id)


def update_person(session: Session, person_id: int, values: dict[str, Any]) -> dict[str, Any] | None:
    existing = get_person(session, person_id, include_related=False)
    if existing is None:
        return None
    normalized = _normalize(values, existing)
    normalized["updated_at"] = _now()
    session.execute(update(people).where(people.c.id == person_id).values(**normalized))
    _save_custom_values(session, person_id, dict(values.get("custom_values") or {}))
    if "full_name" in values or "preferred_name" in values:
        display_name = normalized["preferred_name"] or normalized["full_name"]
        session.execute(update(tasks).where(tasks.c.owner_person_id == person_id).values(owner=display_name, updated_at=_now()))
    session.commit()
    return get_person(session, person_id)


def archive_person(session: Session, person_id: int) -> bool:
    result = session.execute(update(people).where(and_(people.c.id == person_id, people.c.archived_at.is_(None))).values(archived_at=_now().isoformat(), updated_at=_now()))
    if result.rowcount == 0:
        session.rollback()
        return False
    session.commit()
    return True


def list_people_fields(session: Session) -> list[dict[str, Any]]:
    rows = session.execute(select(people_custom_fields).where(people_custom_fields.c.archived_at.is_(None)).order_by(people_custom_fields.c.position, people_custom_fields.c.id)).mappings().all()
    result = []
    for raw in rows:
        field = dict(raw)
        field["config"] = _json_load(field.pop("config_json"), {})
        field["created_at"] = _iso(field["created_at"])
        field["updated_at"] = _iso(field["updated_at"])
        result.append(field)
    return result


def create_people_field(session: Session, values: dict[str, Any]) -> dict[str, Any]:
    name = str(values.get("name") or "").strip()
    field_type = str(values.get("field_type") or "text")
    if not name:
        raise ValueError("name must not be blank")
    if field_type not in VALID_FIELD_TYPES:
        raise ValueError("invalid custom field type")
    base = _field_key(str(values.get("field_key") or name))
    key, suffix = base, 2
    while session.execute(select(people_custom_fields.c.id).where(people_custom_fields.c.field_key == key)).first():
        key, suffix = f"{base[:74]}_{suffix}", suffix + 1
    result = session.execute(insert(people_custom_fields).values(
        name=name, field_key=key, field_type=field_type,
        config_json=json.dumps(values.get("config") or {}, ensure_ascii=False), position=int(values.get("position") or 0),
    ))
    field_id = int(result.inserted_primary_key[0])
    session.commit()
    return next(field for field in list_people_fields(session) if field["id"] == field_id)


def archive_people_field(session: Session, field_id: int) -> bool:
    result = session.execute(update(people_custom_fields).where(and_(people_custom_fields.c.id == field_id, people_custom_fields.c.archived_at.is_(None))).values(archived_at=_now().isoformat(), updated_at=_now()))
    if result.rowcount == 0:
        session.rollback()
        return False
    session.commit()
    return True


def sync_task_owner_link(session: Session, task_id: int, person_id: int | None) -> None:
    session.execute(delete(person_entity_links).where(and_(person_entity_links.c.entity_type == "task", person_entity_links.c.entity_id == task_id, person_entity_links.c.relationship == "assignee")))
    if person_id is not None:
        session.execute(insert(person_entity_links).values(person_id=person_id, entity_type="task", entity_id=task_id, relationship="assignee"))


def create_person_link(session: Session, person_id: int, values: dict[str, Any]) -> dict[str, Any]:
    if get_person(session, person_id, include_related=False) is None:
        raise ValueError("person not found")
    entity_type = str(values.get("entity_type") or "").strip().lower()
    relationship = str(values.get("relationship") or "").strip().lower()
    entity_id = int(values.get("entity_id") or 0)
    if not entity_type or not relationship or entity_id <= 0:
        raise ValueError("entity_type, entity_id and relationship are required")
    result = session.execute(insert(person_entity_links).values(
        person_id=person_id, entity_type=entity_type, entity_id=entity_id,
        relationship=relationship, metadata_json=json.dumps(values.get("metadata") or {}, ensure_ascii=False),
    ))
    session.commit()
    return {"id": int(result.inserted_primary_key[0]), "person_id": person_id, **values}
