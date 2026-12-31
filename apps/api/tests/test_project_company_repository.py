from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.people_repository import create_person, get_person
from app.project_company_repository import (
    create_company, create_entity_field, create_project, get_company, get_project,
    update_company, update_project,
)
from app.sqlalchemy_tables import metadata
from app.task_repository import create_task


def session() -> Session:
    engine = create_engine("sqlite:///:memory:")
    metadata.create_all(engine)
    return Session(engine)


def test_company_project_people_and_task_relationships() -> None:
    db = session()
    person = create_person(db, {"full_name": "An Nguyen"})
    company = create_company(db, {"name": "Acme", "industry": "Technology", "people": [{"person_id": person["id"], "role": "employee", "is_primary": True}]})
    project = create_project(db, {"name": "Admin Console", "company_id": company["id"], "owner_person_id": person["id"], "status": "active", "progress_percent": 25})
    task = create_task(db, {"title": "Build projects page", "project_id": project["id"], "owner_person_id": person["id"]})

    company_detail = get_company(db, company["id"])
    project_detail = get_project(db, project["id"])
    person_detail = get_person(db, person["id"])

    assert company_detail["people"][0]["display_name"] == "An Nguyen"
    assert company_detail["projects"][0]["id"] == project["id"]
    assert project_detail["tasks"][0]["id"] == task["id"]
    assert project_detail["company"]["name"] == "Acme"
    assert person_detail["related"]["company"][0]["name"] == "Acme"
    assert person_detail["related"]["project"][0]["name"] == "Admin Console"


def test_custom_fields_and_project_rename_sync_task_label() -> None:
    db = session()
    field = create_entity_field(db, "project", {"name": "Health", "field_type": "select", "config": {"options": ["green", "red"]}})
    project = create_project(db, {"name": "Original", "custom_values": {field["field_key"]: "green"}})
    task = create_task(db, {"title": "Linked", "project_id": project["id"]})
    updated = update_project(db, project["id"], {"name": "Renamed"})

    assert updated["custom_values"][field["field_key"]] == "green"
    assert get_project(db, project["id"])["name"] == "Renamed"
    assert task["project"] == "Original"
    from app.task_repository import get_task
    assert get_task(db, task["id"])["project"] == "Renamed"


def test_company_people_replacement_and_clear() -> None:
    db = session()
    first = create_person(db, {"full_name": "First Person"})
    second = create_person(db, {"full_name": "Second Person"})
    company = create_company(db, {"name": "People Company", "people": [{"person_id": first["id"], "role": "employee"}]})

    updated = update_company(db, company["id"], {"people": [{"person_id": second["id"], "role": "contact"}]})
    assert [(person["person_id"], person["role"]) for person in updated["people"]] == [(second["id"], "contact")]

    cleared = update_company(db, company["id"], {"people": []})
    assert cleared["people"] == []


def test_project_people_replacement_clear_and_owner_overlap() -> None:
    db = session()
    owner = create_person(db, {"full_name": "Owner Person"})
    member = create_person(db, {"full_name": "Team Member"})
    project = create_project(db, {"name": "Members", "owner_person_id": owner["id"], "people": [{"person_id": member["id"], "role": "designer"}]})

    assert {person["person_id"] for person in project["people"]} == {owner["id"], member["id"]}
    updated = update_project(db, project["id"], {"owner_person_id": owner["id"], "people": [{"person_id": member["id"], "role": "reviewer"}]})
    assert [(person["person_id"], person["role"]) for person in updated["people"]] == [(owner["id"], "owner"), (member["id"], "reviewer")]

    cleared = update_project(db, project["id"], {"owner_person_id": None, "people": []})
    assert cleared["people"] == []
