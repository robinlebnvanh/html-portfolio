"""Persistence helpers for the Admin Console daily task workspace."""

from __future__ import annotations

import json
import re
import unicodedata
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import and_, delete, desc, insert, or_, select, update
from sqlalchemy.orm import Session

from app.sqlalchemy_tables import (
    people,
    person_entity_links,
    projects,
    task_activities,
    task_checklist_items,
    task_custom_field_values,
    task_custom_fields,
    tasks,
)
from app.people_repository import sync_task_owner_link


VALID_STATUSES = {"inbox", "planned", "in_progress", "blocked", "waiting", "done", "cancelled"}
VALID_PRIORITIES = {"urgent", "high", "medium", "low", "none"}
VALID_FIELD_TYPES = {"text", "number", "date", "datetime", "checkbox", "select", "multi_select", "person", "currency", "url"}
TASK_FIELDS = {
    "title", "description", "status", "priority", "project", "owner",
    "planned_date", "planned_start_at", "due_at", "completed_at",
    "estimated_minutes", "actual_minutes", "progress_percent",
    "recurrence_rule", "parent_task_id", "blocked_reason", "tags",
    "sort_order", "custom_values", "owner_person_id", "project_id",
}


def _now() -> datetime:
    return datetime.now(UTC)


def _iso(value: Any) -> str | None:
    if value is None:
        return None
    return value.isoformat() if isinstance(value, datetime) else str(value)


def _json_load(value: Any, default: Any) -> Any:
    if value is None:
        return default
    try:
        return json.loads(str(value))
    except (TypeError, ValueError):
        return default


def _clean_optional(value: Any) -> Any:
    if isinstance(value, str):
        return value.strip() or None
    return value


def _normalize(values: dict[str, Any], existing: dict[str, Any] | None = None) -> dict[str, Any]:
    merged = dict(existing or {})
    merged.update({key: value for key, value in values.items() if key in TASK_FIELDS})
    title = str(merged.get("title") or "").strip()
    if not title:
        raise ValueError("title must not be blank")
    status = str(merged.get("status") or "inbox")
    priority = str(merged.get("priority") or "medium")
    if status not in VALID_STATUSES:
        raise ValueError("invalid task status")
    if priority not in VALID_PRIORITIES:
        raise ValueError("invalid task priority")
    progress = int(merged.get("progress_percent") or 0)
    if progress < 0 or progress > 100:
        raise ValueError("progress_percent must be between 0 and 100")
    if status == "blocked" and not str(merged.get("blocked_reason") or "").strip():
        raise ValueError("blocked_reason is required when status is blocked")
    completed_at = _clean_optional(merged.get("completed_at"))
    if status == "done" and not completed_at:
        completed_at = _now().isoformat()
    elif status != "done":
        completed_at = None
    tags = merged.get("tags") or []
    if not isinstance(tags, list):
        raise ValueError("tags must be a list")
    estimated = merged.get("estimated_minutes")
    actual = merged.get("actual_minutes")
    if estimated is not None and int(estimated) < 0:
        raise ValueError("estimated_minutes must not be negative")
    if actual is not None and int(actual) < 0:
        raise ValueError("actual_minutes must not be negative")
    return {
        "title": title,
        "description": _clean_optional(merged.get("description")),
        "status": status,
        "priority": priority,
        "project": _clean_optional(merged.get("project")),
        "project_id": merged.get("project_id"),
        "owner": _clean_optional(merged.get("owner")),
        "owner_person_id": merged.get("owner_person_id"),
        "planned_date": _clean_optional(merged.get("planned_date")),
        "planned_start_at": _clean_optional(merged.get("planned_start_at")),
        "due_at": _clean_optional(merged.get("due_at")),
        "completed_at": completed_at,
        "estimated_minutes": int(estimated) if estimated is not None else None,
        "actual_minutes": int(actual) if actual is not None else None,
        "progress_percent": 100 if status == "done" else progress,
        "recurrence_rule": _clean_optional(merged.get("recurrence_rule")),
        "parent_task_id": merged.get("parent_task_id"),
        "blocked_reason": _clean_optional(merged.get("blocked_reason")),
        "tags_json": json.dumps([str(tag).strip() for tag in tags if str(tag).strip()], ensure_ascii=False),
        "sort_order": int(merged.get("sort_order") or 0),
    }


def _custom_values(session: Session, task_ids: list[int]) -> dict[int, dict[str, Any]]:
    result: dict[int, dict[str, Any]] = {task_id: {} for task_id in task_ids}
    if not task_ids:
        return result
    rows = session.execute(
        select(
            task_custom_field_values.c.task_id,
            task_custom_fields.c.field_key,
            task_custom_field_values.c.value_json,
        ).join(task_custom_fields, task_custom_fields.c.id == task_custom_field_values.c.field_id)
        .where(task_custom_field_values.c.task_id.in_(task_ids))
    ).mappings().all()
    for row in rows:
        result[int(row["task_id"])][str(row["field_key"])] = _json_load(row["value_json"], None)
    return result


def _checklists(session: Session, task_ids: list[int]) -> dict[int, list[dict[str, Any]]]:
    result: dict[int, list[dict[str, Any]]] = {task_id: [] for task_id in task_ids}
    if not task_ids:
        return result
    rows = session.execute(
        select(task_checklist_items)
        .where(task_checklist_items.c.task_id.in_(task_ids))
        .order_by(task_checklist_items.c.position, task_checklist_items.c.id)
    ).mappings().all()
    for row in rows:
        item = dict(row)
        item["is_done"] = bool(item["is_done"])
        item["created_at"] = _iso(item["created_at"])
        item["updated_at"] = _iso(item["updated_at"])
        result[int(item["task_id"])].append(item)
    return result


def _serialize_tasks(session: Session, rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    ids = [int(row["id"]) for row in rows]
    customs = _custom_values(session, ids)
    checklists = _checklists(session, ids)
    member_links = session.execute(
        select(person_entity_links.c.entity_id, person_entity_links.c.person_id)
        .where(
            person_entity_links.c.entity_type == "task",
            person_entity_links.c.relationship == "member",
            person_entity_links.c.entity_id.in_(ids),
        )
    ).mappings().all() if ids else []
    member_ids_by_task: dict[int, list[int]] = {task_id: [] for task_id in ids}
    for link in member_links:
        member_ids_by_task[int(link["entity_id"])].append(int(link["person_id"]))
    person_ids = {int(row["owner_person_id"]) for row in rows if row.get("owner_person_id") is not None}
    person_ids.update(person_id for ids_for_task in member_ids_by_task.values() for person_id in ids_for_task)
    person_rows = session.execute(select(people.c.id, people.c.full_name, people.c.preferred_name, people.c.email, people.c.avatar_url).where(people.c.id.in_(person_ids))).mappings().all() if person_ids else []
    people_by_id = {int(person["id"]): {**dict(person), "display_name": person["preferred_name"] or person["full_name"]} for person in person_rows}
    project_ids = {int(row["project_id"]) for row in rows if row.get("project_id") is not None}
    project_rows = session.execute(select(projects.c.id, projects.c.name, projects.c.status, projects.c.company_id).where(projects.c.id.in_(project_ids))).mappings().all() if project_ids else []
    projects_by_id = {int(project["id"]): dict(project) for project in project_rows}
    output = []
    for row in rows:
        item = dict(row)
        item["tags"] = _json_load(item.pop("tags_json"), [])
        item["custom_values"] = customs.get(item["id"], {})
        item["checklist"] = checklists.get(item["id"], [])
        item["owner_person"] = people_by_id.get(item.get("owner_person_id"))
        item["members"] = [people_by_id[person_id] for person_id in member_ids_by_task.get(int(item["id"]), []) if person_id in people_by_id]
        item["project_record"] = projects_by_id.get(item.get("project_id"))
        item["created_at"] = _iso(item["created_at"])
        item["updated_at"] = _iso(item["updated_at"])
        output.append(item)
    return output


def get_task(session: Session, task_id: int) -> dict[str, Any] | None:
    row = session.execute(select(tasks).where(tasks.c.id == task_id)).mappings().first()
    return _serialize_tasks(session, [dict(row)])[0] if row else None


def list_tasks(
    session: Session,
    status: str | None = None,
    planned_from: str | None = None,
    planned_to: str | None = None,
    owner: str | None = None,
    search: str | None = None,
    include_archived: bool = False,
) -> dict[str, Any]:
    query = select(tasks)
    if not include_archived:
        query = query.where(tasks.c.archived_at.is_(None))
    if status and status != "all":
        query = query.where(tasks.c.status == status)
    if planned_from:
        query = query.where(tasks.c.planned_date >= planned_from)
    if planned_to:
        query = query.where(tasks.c.planned_date <= planned_to)
    if owner:
        query = query.where(tasks.c.owner == owner)
    if search:
        term = f"%{search.strip()}%"
        query = query.where(or_(tasks.c.title.ilike(term), tasks.c.description.ilike(term)))
    rows = session.execute(
        query.order_by(tasks.c.sort_order, tasks.c.planned_date.is_(None), tasks.c.planned_date, tasks.c.due_at, desc(tasks.c.id))
    ).mappings().all()
    serialized = _serialize_tasks(session, [dict(row) for row in rows])
    return {"total": len(serialized), "tasks": serialized}


def _log(session: Session, task_id: int, action: str, field_name: str | None = None, before: Any = None, after: Any = None) -> None:
    session.execute(insert(task_activities).values(
        task_id=task_id,
        action=action,
        field_name=field_name,
        before_json=json.dumps(before, ensure_ascii=False, default=str) if before is not None else None,
        after_json=json.dumps(after, ensure_ascii=False, default=str) if after is not None else None,
    ))


def _save_custom_values(session: Session, task_id: int, values: dict[str, Any]) -> None:
    if not values:
        return
    fields = session.execute(
        select(task_custom_fields.c.id, task_custom_fields.c.field_key)
        .where(and_(task_custom_fields.c.field_key.in_(values.keys()), task_custom_fields.c.archived_at.is_(None)))
    ).mappings().all()
    by_key = {str(row["field_key"]): int(row["id"]) for row in fields}
    unknown = set(values) - set(by_key)
    if unknown:
        raise ValueError(f"unknown custom field: {sorted(unknown)[0]}")
    for key, value in values.items():
        field_id = by_key[key]
        existing = session.execute(select(task_custom_field_values.c.task_id).where(and_(
            task_custom_field_values.c.task_id == task_id,
            task_custom_field_values.c.field_id == field_id,
        ))).first()
        payload = json.dumps(value, ensure_ascii=False)
        if existing:
            session.execute(update(task_custom_field_values).where(and_(
                task_custom_field_values.c.task_id == task_id,
                task_custom_field_values.c.field_id == field_id,
            )).values(value_json=payload, updated_at=_now()))
        else:
            session.execute(insert(task_custom_field_values).values(task_id=task_id, field_id=field_id, value_json=payload))


def _validated_member_person_ids(session: Session, values: list[Any]) -> list[int]:
    person_ids = list(dict.fromkeys(int(value) for value in values if value is not None))
    if not person_ids:
        return []
    rows = session.execute(
        select(people.c.id).where(people.c.id.in_(person_ids), people.c.archived_at.is_(None))
    ).scalars().all()
    valid = {int(person_id) for person_id in rows}
    missing = [person_id for person_id in person_ids if person_id not in valid]
    if missing:
        raise ValueError(f"member person not found: {missing[0]}")
    return person_ids


def sync_task_member_links(session: Session, task_id: int, person_ids: list[int]) -> None:
    session.execute(delete(person_entity_links).where(
        person_entity_links.c.entity_type == "task",
        person_entity_links.c.entity_id == task_id,
        person_entity_links.c.relationship == "member",
    ))
    for person_id in person_ids:
        session.execute(insert(person_entity_links).values(
            person_id=person_id, entity_type="task", entity_id=task_id, relationship="member",
        ))


def create_task(session: Session, values: dict[str, Any]) -> dict[str, Any]:
    project_id = values.get("project_id")
    if project_id is not None:
        project = session.execute(select(projects.c.name, projects.c.archived_at).where(projects.c.id == project_id)).mappings().first()
        if not project or project["archived_at"] is not None:
            raise ValueError("project not found")
        values = {**values, "project": project["name"]}
    owner_person_id = values.get("owner_person_id")
    if owner_person_id is not None:
        person = session.execute(select(people.c.full_name, people.c.preferred_name, people.c.archived_at).where(people.c.id == owner_person_id)).mappings().first()
        if not person or person["archived_at"] is not None:
            raise ValueError("owner person not found")
        values = {**values, "owner": person["preferred_name"] or person["full_name"]}
    custom_values = dict(values.get("custom_values") or {})
    member_person_ids = _validated_member_person_ids(session, values.get("member_person_ids") or [])
    normalized = _normalize(values)
    result = session.execute(insert(tasks).values(**normalized))
    task_id = int(result.inserted_primary_key[0])
    sync_task_owner_link(session, task_id, owner_person_id)
    sync_task_member_links(session, task_id, member_person_ids)
    _save_custom_values(session, task_id, custom_values)
    _log(session, task_id, "created", after=normalized)
    session.commit()
    return get_task(session, task_id)


def update_task(session: Session, task_id: int, values: dict[str, Any]) -> dict[str, Any] | None:
    existing = get_task(session, task_id)
    if existing is None:
        return None
    if "owner_person_id" in values:
        owner_person_id = values.get("owner_person_id")
        if owner_person_id is not None:
            person = session.execute(select(people.c.full_name, people.c.preferred_name, people.c.archived_at).where(people.c.id == owner_person_id)).mappings().first()
            if not person or person["archived_at"] is not None:
                raise ValueError("owner person not found")
            values = {**values, "owner": person["preferred_name"] or person["full_name"]}
        else:
            values = {**values, "owner": None}
    if "project_id" in values:
        project_id = values.get("project_id")
        if project_id is not None:
            project = session.execute(select(projects.c.name, projects.c.archived_at).where(projects.c.id == project_id)).mappings().first()
            if not project or project["archived_at"] is not None:
                raise ValueError("project not found")
            values = {**values, "project": project["name"]}
        else:
            values = {**values, "project": None}
    custom_values = dict(values.get("custom_values") or {})
    member_person_ids = _validated_member_person_ids(session, values.get("member_person_ids") or []) if "member_person_ids" in values else None
    normalized = _normalize(values, existing)
    normalized["updated_at"] = _now()
    session.execute(update(tasks).where(tasks.c.id == task_id).values(**normalized))
    if "owner_person_id" in values:
        sync_task_owner_link(session, task_id, values.get("owner_person_id"))
    if member_person_ids is not None:
        sync_task_member_links(session, task_id, member_person_ids)
    _save_custom_values(session, task_id, custom_values)
    for key in values:
        if key in TASK_FIELDS and key != "custom_values" and existing.get(key) != values.get(key):
            _log(session, task_id, "updated", key, existing.get(key), values.get(key))
    if custom_values:
        _log(session, task_id, "custom_fields_updated", after=custom_values)
    session.commit()
    return get_task(session, task_id)


def archive_task(session: Session, task_id: int) -> bool:
    result = session.execute(update(tasks).where(and_(tasks.c.id == task_id, tasks.c.archived_at.is_(None))).values(archived_at=_now().isoformat(), updated_at=_now()))
    if result.rowcount == 0:
        session.rollback()
        return False
    sync_task_owner_link(session, task_id, None)
    sync_task_member_links(session, task_id, [])
    _log(session, task_id, "archived")
    session.commit()
    return True


def list_custom_fields(session: Session) -> list[dict[str, Any]]:
    rows = session.execute(select(task_custom_fields).where(task_custom_fields.c.archived_at.is_(None)).order_by(task_custom_fields.c.position, task_custom_fields.c.id)).mappings().all()
    result = []
    for row in rows:
        item = dict(row)
        item["config"] = _json_load(item.pop("config_json"), {})
        item["is_required"] = bool(item["is_required"])
        item["created_at"] = _iso(item["created_at"])
        item["updated_at"] = _iso(item["updated_at"])
        result.append(item)
    return result


def _field_key(name: str) -> str:
    ascii_name = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode("ascii")
    key = re.sub(r"[^a-z0-9]+", "_", ascii_name.lower()).strip("_")
    return key[:80] or "field"


def create_custom_field(session: Session, values: dict[str, Any]) -> dict[str, Any]:
    name = str(values.get("name") or "").strip()
    field_type = str(values.get("field_type") or "text")
    if not name:
        raise ValueError("name must not be blank")
    if field_type not in VALID_FIELD_TYPES:
        raise ValueError("invalid custom field type")
    base = _field_key(str(values.get("field_key") or name))
    key, suffix = base, 2
    while session.execute(select(task_custom_fields.c.id).where(task_custom_fields.c.field_key == key)).first():
        key, suffix = f"{base[:74]}_{suffix}", suffix + 1
    result = session.execute(insert(task_custom_fields).values(
        name=name,
        field_key=key,
        field_type=field_type,
        config_json=json.dumps(values.get("config") or {}, ensure_ascii=False),
        is_required=bool(values.get("is_required", False)),
        position=int(values.get("position") or 0),
    ))
    field_id = int(result.inserted_primary_key[0])
    session.commit()
    return next(field for field in list_custom_fields(session) if field["id"] == field_id)


def update_custom_field(session: Session, field_id: int, values: dict[str, Any]) -> dict[str, Any] | None:
    existing = next((field for field in list_custom_fields(session) if field["id"] == field_id), None)
    if existing is None:
        return None
    payload: dict[str, Any] = {"updated_at": _now()}
    if "name" in values:
        name = str(values["name"] or "").strip()
        if not name:
            raise ValueError("name must not be blank")
        payload["name"] = name
    if "field_type" in values:
        field_type = str(values["field_type"])
        if field_type not in VALID_FIELD_TYPES:
            raise ValueError("invalid custom field type")
        payload["field_type"] = field_type
    if "config" in values:
        payload["config_json"] = json.dumps(values["config"] or {}, ensure_ascii=False)
    if "is_required" in values:
        payload["is_required"] = bool(values["is_required"])
    if "position" in values:
        payload["position"] = int(values["position"])
    session.execute(update(task_custom_fields).where(task_custom_fields.c.id == field_id).values(**payload))
    session.commit()
    return next(field for field in list_custom_fields(session) if field["id"] == field_id)


def archive_custom_field(session: Session, field_id: int) -> bool:
    result = session.execute(update(task_custom_fields).where(and_(task_custom_fields.c.id == field_id, task_custom_fields.c.archived_at.is_(None))).values(archived_at=_now().isoformat(), updated_at=_now()))
    if result.rowcount == 0:
        session.rollback()
        return False
    session.commit()
    return True


def create_checklist_item(session: Session, task_id: int, values: dict[str, Any]) -> dict[str, Any] | None:
    if get_task(session, task_id) is None:
        return None
    title = str(values.get("title") or "").strip()
    if not title:
        raise ValueError("title must not be blank")
    result = session.execute(insert(task_checklist_items).values(task_id=task_id, title=title, position=int(values.get("position") or 0)))
    item_id = int(result.inserted_primary_key[0])
    _log(session, task_id, "checklist_created", after={"id": item_id, "title": title})
    session.commit()
    return next(item for item in get_task(session, task_id)["checklist"] if item["id"] == item_id)


def update_checklist_item(session: Session, task_id: int, item_id: int, values: dict[str, Any]) -> dict[str, Any] | None:
    current = session.execute(select(task_checklist_items).where(and_(task_checklist_items.c.id == item_id, task_checklist_items.c.task_id == task_id))).mappings().first()
    if not current:
        return None
    payload: dict[str, Any] = {"updated_at": _now()}
    if "title" in values:
        title = str(values["title"] or "").strip()
        if not title:
            raise ValueError("title must not be blank")
        payload["title"] = title
    if "position" in values:
        payload["position"] = int(values["position"])
    if "is_done" in values:
        payload["is_done"] = bool(values["is_done"])
        payload["completed_at"] = _now().isoformat() if payload["is_done"] else None
    session.execute(update(task_checklist_items).where(task_checklist_items.c.id == item_id).values(**payload))
    _log(session, task_id, "checklist_updated", after={"id": item_id, **values})
    session.commit()
    return next(item for item in get_task(session, task_id)["checklist"] if item["id"] == item_id)


def delete_checklist_item(session: Session, task_id: int, item_id: int) -> bool:
    result = session.execute(delete(task_checklist_items).where(and_(task_checklist_items.c.id == item_id, task_checklist_items.c.task_id == task_id)))
    if result.rowcount == 0:
        session.rollback()
        return False
    _log(session, task_id, "checklist_deleted", after={"id": item_id})
    session.commit()
    return True
