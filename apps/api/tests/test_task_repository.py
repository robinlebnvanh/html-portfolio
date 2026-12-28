"""Behavior tests for extensible daily task management."""

from __future__ import annotations

import os
import tempfile
import unittest
from pathlib import Path

from app.database import initialize_database
from app.sqlalchemy_database import get_engine, get_session, get_session_factory
from app.task_repository import (
    archive_task,
    create_checklist_item,
    create_custom_field,
    create_task,
    list_tasks,
    update_checklist_item,
    update_task,
)


class TaskRepositoryTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory()
        database_path = Path(self.temp_dir.name) / "tasks.sqlite3"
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

    def test_create_complete_reopen_and_archive_task(self) -> None:
        task = create_task(self.session, {
            "title": "Prepare weekly plan",
            "status": "planned",
            "planned_date": "2026-12-28",
            "priority": "high",
            "owner": "Robin",
            "tags": ["planning"],
        })
        self.assertEqual(task["owner"], "Robin")
        self.assertEqual(task["tags"], ["planning"])
        self.assertIsNone(task["completed_at"])

        done = update_task(self.session, task["id"], {"status": "done"})
        self.assertEqual(done["progress_percent"], 100)
        self.assertIsNotNone(done["completed_at"])

        reopened = update_task(self.session, task["id"], {"status": "in_progress", "progress_percent": 60})
        self.assertIsNone(reopened["completed_at"])
        self.assertEqual(reopened["progress_percent"], 60)
        self.assertTrue(archive_task(self.session, task["id"]))
        self.assertEqual(list_tasks(self.session)["total"], 0)

    def test_blocked_task_requires_reason(self) -> None:
        with self.assertRaisesRegex(ValueError, "blocked_reason"):
            create_task(self.session, {"title": "Waiting task", "status": "blocked"})

    def test_custom_field_values_are_returned_by_key(self) -> None:
        field = create_custom_field(self.session, {
            "name": "Chi phí",
            "field_type": "currency",
            "config": {"currency": "AUD"},
        })
        self.assertEqual(field["field_key"], "chi_phi")
        task = create_task(self.session, {
            "title": "Buy supplies",
            "custom_values": {field["field_key"]: 45.5},
        })
        self.assertEqual(task["custom_values"][field["field_key"]], 45.5)

    def test_checklist_items_can_be_completed(self) -> None:
        task = create_task(self.session, {"title": "Publish report"})
        item = create_checklist_item(self.session, task["id"], {"title": "Review figures"})
        updated = update_checklist_item(self.session, task["id"], item["id"], {"is_done": True})
        self.assertTrue(updated["is_done"])
        self.assertIsNotNone(updated["completed_at"])


if __name__ == "__main__":
    unittest.main()
