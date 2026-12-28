"""Company and project persistence with people/task relationships."""

from __future__ import annotations

import json
import re
import unicodedata
from datetime import UTC, datetime
from decimal import Decimal
from typing import Any

from sqlalchemy import and_, delete, func, insert, or_, select, update
from sqlalchemy.orm import Session

from app.sqlalchemy_tables import (
    companies, company_people, entity_custom_fields, entity_custom_field_values,
    people, person_entity_links, project_people, projects, tasks,
)

VALID_FIELD_TYPES = {"text", "number", "date", "datetime", "checkbox", "select", "multi_select", "person", "currency", "url"}
COMPANY_STATUSES = {"prospect", "active", "inactive", "former"}
PROJECT_STATUSES = {"idea", "planned", "active", "on_hold", "completed", "cancelled"}
PRIORITIES = {"urgent", "high", "medium", "low", "none"}
COMPANY_FIELDS = {"name", "legal_name", "company_type", "industry", "status", "website_url", "email", "phone", "tax_id", "registration_number", "country", "address", "employee_count", "description", "notes", "tags", "people", "custom_values"}
PROJECT_FIELDS = {"name", "code", "description", "status", "priority", "company_id", "owner_person_id", "start_date", "due_date", "completed_at", "budget_amount", "budget_currency", "progress_percent", "repository_url", "document_url", "notes", "tags", "people", "custom_values"}


def _now() -> datetime:
    return datetime.now(UTC)


def _iso(value: Any) -> str | None:
    return value.isoformat() if isinstance(value, datetime) else (str(value) if value is not None else None)


def _json(value: Any, default: Any) -> Any:
    try:
        return json.loads(str(value)) if value is not None else default
    except (TypeError, ValueError):
        return default


def _optional(value: Any) -> Any:
    return value.strip() or None if isinstance(value, str) else value


def _key(name: str) -> str:
    ascii_name = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode("ascii")
    return re.sub(r"[^a-z0-9]+", "_", ascii_name.lower()).strip("_")[:80] or "field"


def _normalize_tags(value: Any) -> str:
    if not isinstance(value or [], list):
        raise ValueError("tags must be a list")
    return json.dumps([str(tag).strip() for tag in (value or []) if str(tag).strip()], ensure_ascii=False)


def _normalize_company(values: dict[str, Any], existing: dict[str, Any] | None = None) -> dict[str, Any]:
    merged = dict(existing or {}); merged.update({k: v for k, v in values.items() if k in COMPANY_FIELDS})
    name = str(merged.get("name") or "").strip(); status = str(merged.get("status") or "active")
    if not name: raise ValueError("name must not be blank")
    if status not in COMPANY_STATUSES: raise ValueError("invalid company status")
    count = merged.get("employee_count")
    if count is not None and int(count) < 0: raise ValueError("employee_count must not be negative")
    return {"name": name, "legal_name": _optional(merged.get("legal_name")), "company_type": _optional(merged.get("company_type")),
            "industry": _optional(merged.get("industry")), "status": status, "website_url": _optional(merged.get("website_url")),
            "email": _optional(merged.get("email")), "phone": _optional(merged.get("phone")), "tax_id": _optional(merged.get("tax_id")),
            "registration_number": _optional(merged.get("registration_number")), "country": _optional(merged.get("country")),
            "address": _optional(merged.get("address")), "employee_count": int(count) if count is not None else None,
            "description": _optional(merged.get("description")), "notes": _optional(merged.get("notes")),
            "tags_json": _normalize_tags(merged.get("tags"))}


def _normalize_project(values: dict[str, Any], existing: dict[str, Any] | None = None) -> dict[str, Any]:
    merged = dict(existing or {}); merged.update({k: v for k, v in values.items() if k in PROJECT_FIELDS})
    name = str(merged.get("name") or "").strip(); status = str(merged.get("status") or "planned"); priority = str(merged.get("priority") or "medium")
    if not name: raise ValueError("name must not be blank")
    if status not in PROJECT_STATUSES: raise ValueError("invalid project status")
    if priority not in PRIORITIES: raise ValueError("invalid project priority")
    progress = int(merged.get("progress_percent") or 0)
    if not 0 <= progress <= 100: raise ValueError("progress_percent must be between 0 and 100")
    budget = merged.get("budget_amount")
    if budget is not None and Decimal(str(budget)) < 0: raise ValueError("budget_amount must not be negative")
    completed_at = _optional(merged.get("completed_at"))
    if status == "completed" and not completed_at: completed_at = _now().isoformat()
    if status != "completed": completed_at = None
    return {"name": name, "code": _optional(merged.get("code")), "description": _optional(merged.get("description")),
            "status": status, "priority": priority, "company_id": merged.get("company_id"), "owner_person_id": merged.get("owner_person_id"),
            "start_date": _optional(merged.get("start_date")), "due_date": _optional(merged.get("due_date")), "completed_at": completed_at,
            "budget_amount": budget, "budget_currency": str(merged.get("budget_currency") or "AUD").upper()[:3],
            "progress_percent": 100 if status == "completed" else progress, "repository_url": _optional(merged.get("repository_url")),
            "document_url": _optional(merged.get("document_url")), "notes": _optional(merged.get("notes")),
            "tags_json": _normalize_tags(merged.get("tags"))}


def list_entity_fields(session: Session, entity_type: str) -> list[dict[str, Any]]:
    rows = session.execute(select(entity_custom_fields).where(and_(entity_custom_fields.c.entity_type == entity_type, entity_custom_fields.c.archived_at.is_(None))).order_by(entity_custom_fields.c.position, entity_custom_fields.c.id)).mappings().all()
    return [{**dict(row), "config": _json(row["config_json"], {})} for row in rows]


def create_entity_field(session: Session, entity_type: str, values: dict[str, Any]) -> dict[str, Any]:
    if entity_type not in {"company", "project"}: raise ValueError("invalid entity type")
    name = str(values.get("name") or "").strip(); field_type = str(values.get("field_type") or "text")
    if not name: raise ValueError("name must not be blank")
    if field_type not in VALID_FIELD_TYPES: raise ValueError("invalid custom field type")
    base = _key(str(values.get("field_key") or name)); key, suffix = base, 2
    while session.execute(select(entity_custom_fields.c.id).where(and_(entity_custom_fields.c.entity_type == entity_type, entity_custom_fields.c.field_key == key))).first():
        key, suffix = f"{base[:74]}_{suffix}", suffix + 1
    result = session.execute(insert(entity_custom_fields).values(entity_type=entity_type, name=name, field_key=key, field_type=field_type, config_json=json.dumps(values.get("config") or {}, ensure_ascii=False), position=int(values.get("position") or 0)))
    field_id = int(result.inserted_primary_key[0]); session.commit()
    return next(field for field in list_entity_fields(session, entity_type) if field["id"] == field_id)


def archive_entity_field(session: Session, entity_type: str, field_id: int) -> bool:
    result = session.execute(update(entity_custom_fields).where(and_(entity_custom_fields.c.id == field_id, entity_custom_fields.c.entity_type == entity_type, entity_custom_fields.c.archived_at.is_(None))).values(archived_at=_now().isoformat()))
    session.commit() if result.rowcount else session.rollback(); return bool(result.rowcount)


def _custom_values(session: Session, entity_type: str, ids: list[int]) -> dict[int, dict[str, Any]]:
    output = {entity_id: {} for entity_id in ids}
    if not ids: return output
    rows = session.execute(select(entity_custom_field_values.c.entity_id, entity_custom_fields.c.field_key, entity_custom_field_values.c.value_json).join(entity_custom_fields, entity_custom_fields.c.id == entity_custom_field_values.c.field_id).where(and_(entity_custom_field_values.c.entity_type == entity_type, entity_custom_field_values.c.entity_id.in_(ids)))).mappings().all()
    for row in rows: output[int(row["entity_id"])][str(row["field_key"])] = _json(row["value_json"], None)
    return output


def _save_custom_values(session: Session, entity_type: str, entity_id: int, values: dict[str, Any]) -> None:
    if not values: return
    fields = session.execute(select(entity_custom_fields.c.id, entity_custom_fields.c.field_key).where(and_(entity_custom_fields.c.entity_type == entity_type, entity_custom_fields.c.field_key.in_(values.keys()), entity_custom_fields.c.archived_at.is_(None)))).mappings().all()
    by_key = {str(row["field_key"]): int(row["id"]) for row in fields}; unknown = set(values) - set(by_key)
    if unknown: raise ValueError(f"unknown {entity_type} custom field: {sorted(unknown)[0]}")
    for key, value in values.items():
        condition = and_(entity_custom_field_values.c.entity_type == entity_type, entity_custom_field_values.c.entity_id == entity_id, entity_custom_field_values.c.field_id == by_key[key])
        payload = json.dumps(value, ensure_ascii=False)
        if session.execute(select(entity_custom_field_values.c.field_id).where(condition)).first():
            session.execute(update(entity_custom_field_values).where(condition).values(value_json=payload, updated_at=_now()))
        else:
            session.execute(insert(entity_custom_field_values).values(entity_type=entity_type, entity_id=entity_id, field_id=by_key[key], value_json=payload))


def _people_details(session: Session, relation, id_column, entity_id: int) -> list[dict[str, Any]]:
    rows = session.execute(select(relation, people.c.full_name, people.c.preferred_name, people.c.email, people.c.avatar_url).join(people, people.c.id == relation.c.person_id).where(id_column == entity_id).order_by(relation.c.is_primary.desc(), people.c.full_name)).mappings().all()
    return [{**dict(row), "display_name": row["preferred_name"] or row["full_name"]} for row in rows]


def _sync_people(session: Session, entity_type: str, entity_id: int, members: list[dict[str, Any]], relation, id_column) -> None:
    session.execute(delete(relation).where(id_column == entity_id))
    session.execute(delete(person_entity_links).where(and_(person_entity_links.c.entity_type == entity_type, person_entity_links.c.entity_id == entity_id)))
    seen: set[int] = set()
    for member in members or []:
        person_id = int(member.get("person_id") or 0)
        if person_id <= 0 or person_id in seen: continue
        seen.add(person_id); role = str(member.get("role") or "member").strip() or "member"
        payload = {id_column.name: entity_id, "person_id": person_id, "role": role, "is_primary": bool(member.get("is_primary"))}
        if entity_type == "company": payload.update({"department": _optional(member.get("department")), "start_date": _optional(member.get("start_date")), "end_date": _optional(member.get("end_date"))})
        session.execute(insert(relation).values(**payload))
        session.execute(insert(person_entity_links).values(person_id=person_id, entity_type=entity_type, entity_id=entity_id, relationship=role))


def _serialize_companies(session: Session, rows: list[dict[str, Any]], detail: bool = False) -> list[dict[str, Any]]:
    ids = [int(row["id"]) for row in rows]; customs = _custom_values(session, "company", ids)
    project_counts = dict(session.execute(select(projects.c.company_id, func.count(projects.c.id)).where(and_(projects.c.company_id.in_(ids), projects.c.archived_at.is_(None))).group_by(projects.c.company_id)).all()) if ids else {}
    output = []
    for raw in rows:
        item = dict(raw); item["tags"] = _json(item.pop("tags_json"), []); item["custom_values"] = customs.get(item["id"], {}); item["project_count"] = int(project_counts.get(item["id"], 0)); item["created_at"] = _iso(item["created_at"]); item["updated_at"] = _iso(item["updated_at"])
        if detail:
            item["people"] = _people_details(session, company_people, company_people.c.company_id, item["id"])
            item["projects"] = _serialize_projects(session, [dict(row) for row in session.execute(select(projects).where(and_(projects.c.company_id == item["id"], projects.c.archived_at.is_(None))).order_by(projects.c.name)).mappings().all()])
        output.append(item)
    return output


def _serialize_projects(session: Session, rows: list[dict[str, Any]], detail: bool = False) -> list[dict[str, Any]]:
    ids = [int(row["id"]) for row in rows]; customs = _custom_values(session, "project", ids)
    company_ids = {int(row["company_id"]) for row in rows if row.get("company_id")}; person_ids = {int(row["owner_person_id"]) for row in rows if row.get("owner_person_id")}
    companies_by_id = {int(row["id"]): dict(row) for row in session.execute(select(companies.c.id, companies.c.name).where(companies.c.id.in_(company_ids))).mappings().all()} if company_ids else {}
    people_by_id = {int(row["id"]): {**dict(row), "display_name": row["preferred_name"] or row["full_name"]} for row in session.execute(select(people.c.id, people.c.full_name, people.c.preferred_name).where(people.c.id.in_(person_ids))).mappings().all()} if person_ids else {}
    output = []
    for raw in rows:
        item = dict(raw); item["budget_amount"] = float(item["budget_amount"]) if item.get("budget_amount") is not None else None; item["tags"] = _json(item.pop("tags_json"), []); item["custom_values"] = customs.get(item["id"], {}); item["company"] = companies_by_id.get(item.get("company_id")); item["owner_person"] = people_by_id.get(item.get("owner_person_id")); item["created_at"] = _iso(item["created_at"]); item["updated_at"] = _iso(item["updated_at"])
        item["task_count"] = int(session.scalar(select(func.count(tasks.c.id)).where(and_(tasks.c.project_id == item["id"], tasks.c.archived_at.is_(None)))) or 0)
        if detail:
            item["people"] = _people_details(session, project_people, project_people.c.project_id, item["id"])
            item["tasks"] = [dict(row) for row in session.execute(select(tasks.c.id, tasks.c.title, tasks.c.status, tasks.c.priority, tasks.c.planned_date, tasks.c.due_at).where(and_(tasks.c.project_id == item["id"], tasks.c.archived_at.is_(None))).order_by(tasks.c.planned_date, tasks.c.id)).mappings().all()]
        output.append(item)
    return output


def list_companies(session: Session, search: str | None = None) -> dict[str, Any]:
    query = select(companies).where(companies.c.archived_at.is_(None))
    if search:
        term = f"%{search.strip()}%"; query = query.where(or_(companies.c.name.ilike(term), companies.c.legal_name.ilike(term), companies.c.industry.ilike(term), companies.c.email.ilike(term)))
    result = _serialize_companies(session, [dict(row) for row in session.execute(query.order_by(companies.c.name)).mappings().all()]); return {"total": len(result), "companies": result}


def get_company(session: Session, company_id: int) -> dict[str, Any] | None:
    row = session.execute(select(companies).where(companies.c.id == company_id)).mappings().first(); return _serialize_companies(session, [dict(row)], True)[0] if row else None


def create_company(session: Session, values: dict[str, Any]) -> dict[str, Any]:
    result = session.execute(insert(companies).values(**_normalize_company(values))); company_id = int(result.inserted_primary_key[0]); _save_custom_values(session, "company", company_id, dict(values.get("custom_values") or {})); _sync_people(session, "company", company_id, list(values.get("people") or []), company_people, company_people.c.company_id); session.commit(); return get_company(session, company_id)


def update_company(session: Session, company_id: int, values: dict[str, Any]) -> dict[str, Any] | None:
    existing = get_company(session, company_id)
    if not existing: return None
    normalized = _normalize_company(values, existing); normalized["updated_at"] = _now(); session.execute(update(companies).where(companies.c.id == company_id).values(**normalized)); _save_custom_values(session, "company", company_id, dict(values.get("custom_values") or {}))
    if "people" in values: _sync_people(session, "company", company_id, list(values.get("people") or []), company_people, company_people.c.company_id)
    session.commit(); return get_company(session, company_id)


def list_projects(session: Session, search: str | None = None) -> dict[str, Any]:
    query = select(projects).where(projects.c.archived_at.is_(None))
    if search:
        term = f"%{search.strip()}%"; query = query.where(or_(projects.c.name.ilike(term), projects.c.code.ilike(term), projects.c.description.ilike(term)))
    result = _serialize_projects(session, [dict(row) for row in session.execute(query.order_by(projects.c.due_date, projects.c.name)).mappings().all()]); return {"total": len(result), "projects": result}


def get_project(session: Session, project_id: int) -> dict[str, Any] | None:
    row = session.execute(select(projects).where(projects.c.id == project_id)).mappings().first(); return _serialize_projects(session, [dict(row)], True)[0] if row else None


def create_project(session: Session, values: dict[str, Any]) -> dict[str, Any]:
    result = session.execute(insert(projects).values(**_normalize_project(values))); project_id = int(result.inserted_primary_key[0]); _save_custom_values(session, "project", project_id, dict(values.get("custom_values") or {})); members = list(values.get("people") or []); owner = values.get("owner_person_id")
    if owner and not any(int(item.get("person_id") or 0) == int(owner) for item in members): members.append({"person_id": owner, "role": "owner", "is_primary": True})
    _sync_people(session, "project", project_id, members, project_people, project_people.c.project_id); session.commit(); return get_project(session, project_id)


def update_project(session: Session, project_id: int, values: dict[str, Any]) -> dict[str, Any] | None:
    existing = get_project(session, project_id)
    if not existing: return None
    normalized = _normalize_project(values, existing); normalized["updated_at"] = _now(); session.execute(update(projects).where(projects.c.id == project_id).values(**normalized)); _save_custom_values(session, "project", project_id, dict(values.get("custom_values") or {}))
    if "people" in values or "owner_person_id" in values:
        members = list(values.get("people", existing.get("people") or [])); owner = normalized.get("owner_person_id")
        if owner and not any(int(item.get("person_id") or 0) == int(owner) for item in members): members.append({"person_id": owner, "role": "owner", "is_primary": True})
        _sync_people(session, "project", project_id, members, project_people, project_people.c.project_id)
    session.execute(update(tasks).where(tasks.c.project_id == project_id).values(project=normalized["name"], updated_at=_now())); session.commit(); return get_project(session, project_id)


def archive_entity(session: Session, entity_type: str, entity_id: int) -> bool:
    table = companies if entity_type == "company" else projects
    result = session.execute(update(table).where(and_(table.c.id == entity_id, table.c.archived_at.is_(None))).values(archived_at=_now().isoformat(), updated_at=_now())); session.commit() if result.rowcount else session.rollback(); return bool(result.rowcount)
