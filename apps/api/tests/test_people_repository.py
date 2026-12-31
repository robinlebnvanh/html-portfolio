"""Behavior tests for the People directory and task relationships."""

from __future__ import annotations

import os
import tempfile
import unittest
from pathlib import Path

from app.database import initialize_database
from app.people_repository import create_people_field, create_person, get_person, list_people, update_person
from app.sqlalchemy_database import get_engine, get_session, get_session_factory
from app.task_repository import create_task, update_task


class PeopleRepositoryTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory()
        database_path = Path(self.temp_dir.name) / "people.sqlite3"
        os.environ["PRJ008_DB_PATH"] = str(database_path)
        get_engine.cache_clear()
        get_session_factory.cache_clear()
        initialize_database()
        self.session = get_session()

    def tearDown(self) -> None:
        self.session.close()
        get_session_factory.cache_clear()
        get_engine.cache_clear()
        os.environ.pop("PRJ008_DB_PATH", None)
        self.temp_dir.cleanup()

    def test_person_profile_supports_custom_fields(self) -> None:
        field = create_people_field(self.session, {"name": "Sở thích", "field_type": "multi_select"})
        self.assertEqual(field["field_key"], "so_thich")
        person = create_person(self.session, {
            "full_name": "Nguyễn Minh Anh",
            "preferred_name": "Minh Anh",
            "email": "minhanh@example.com",
            "tags": ["friend", "designer"],
            "custom_values": {"so_thich": ["Photography", "Travel"]},
        })
        self.assertEqual(person["display_name"], "Minh Anh")
        self.assertEqual(person["custom_values"]["so_thich"], ["Photography", "Travel"])
        self.assertEqual(list_people(self.session)["total"], 1)

    def test_task_assignee_appears_as_people_backlink(self) -> None:
        person = create_person(self.session, {"full_name": "Robin Le", "email": "robin@example.com"})
        teammate = create_person(self.session, {"full_name": "Minh Anh", "email": "minh@example.com"})
        task = create_task(self.session, {
            "title": "Prepare launch",
            "status": "planned",
            "owner_person_id": person["id"],
            "member_person_ids": [person["id"], teammate["id"]],
        })
        self.assertEqual(task["owner"], "Robin Le")
        self.assertEqual(task["owner_person"]["id"], person["id"])
        self.assertEqual({member["id"] for member in task["members"]}, {person["id"], teammate["id"]})

        profile = get_person(self.session, person["id"])
        self.assertEqual(profile["related_count"], 2)
        self.assertEqual(profile["related"]["task"][0]["title"], "Prepare launch")

        updated = update_person(self.session, person["id"], {"preferred_name": "Robin"})
        self.assertEqual(updated["display_name"], "Robin")
        reassigned = update_task(self.session, task["id"], {"owner_person_id": None})
        self.assertIsNone(reassigned["owner_person_id"])
        self.assertEqual(get_person(self.session, person["id"])["related_count"], 1)

        updated_members = update_task(self.session, task["id"], {"member_person_ids": [teammate["id"]]})
        self.assertEqual([member["id"] for member in updated_members["members"]], [teammate["id"]])
        self.assertEqual(get_person(self.session, teammate["id"])["related_count"], 1)

    def test_person_profile_supports_solar_lunar_recurring_dates(self) -> None:
        person = create_person(self.session, {
            "full_name": "Nguyễn Văn B",
            "birthday": "1990-05-12",
            "birthday_lunar": "1990-04-18",
            "anniversary_date": "2020-09-20",
            "anniversary_lunar": "2020-08-03",
            "death_date": "2024-02-10",
            "death_lunar": "2024-01-01",
            "date_reminders_enabled": False,
        })
        profile = get_person(self.session, person["id"])
        self.assertEqual(profile["birthday_lunar"], "1990-04-18")
        self.assertEqual(profile["anniversary_lunar"], "2020-08-03")
        self.assertEqual(profile["death_date"], "2024-02-10")
        self.assertFalse(profile["date_reminders_enabled"])


if __name__ == "__main__":
    unittest.main()
