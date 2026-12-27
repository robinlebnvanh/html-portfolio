"""Behavior tests for cleaning shift persistence and calculations."""

from __future__ import annotations

import os
import tempfile
import unittest
from pathlib import Path

from app.database import initialize_database
from app.shift_repository import create_shift, delete_shift, list_shifts, update_shift
from app.sqlalchemy_database import get_engine, get_session, get_session_factory


class ShiftRepositoryTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory()
        database_path = Path(self.temp_dir.name) / "shifts.sqlite3"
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

    def test_create_shift_calculates_hours_and_amount(self) -> None:
        shift = create_shift(
            self.session,
            {
                "date": "2026-12-27",
                "start": "08:00",
                "end": "13:30",
                "break_min": 30,
                "address": "Kelvin Grove",
                "rate": 42.5,
                "note": "Regular clean",
            },
        )

        self.assertEqual(shift["hours"], 5.0)
        self.assertEqual(shift["amount"], 212.5)
        self.assertEqual(list_shifts(self.session)["total"], 1)

    def test_overnight_shift_and_update_are_supported(self) -> None:
        shift = create_shift(
            self.session,
            {
                "date": "2026-12-27",
                "start": "22:00",
                "end": "02:30",
                "break_min": 30,
                "address": "Newstead",
                "rate": 50,
            },
        )
        updated = update_shift(self.session, shift["id"], {"rate": 55})

        self.assertEqual(updated["hours"], 4.0)
        self.assertEqual(updated["amount"], 220.0)

    def test_filters_and_delete(self) -> None:
        first = create_shift(
            self.session,
            {"date": "2026-12-20", "start": "09:00", "end": "11:00", "break_min": 0, "address": "Paddington", "rate": 40},
        )
        create_shift(
            self.session,
            {"date": "2026-12-27", "start": "09:00", "end": "12:00", "break_min": 0, "address": "Newstead", "rate": 40},
        )

        result = list_shifts(self.session, from_date="2026-12-25", to_date="2026-12-31")

        self.assertEqual(result["total"], 1)
        self.assertEqual(result["shifts"][0]["address"], "Newstead")
        self.assertTrue(delete_shift(self.session, first["id"]))
        self.assertFalse(delete_shift(self.session, 999))

    def test_break_cannot_consume_entire_shift(self) -> None:
        with self.assertRaisesRegex(ValueError, "shorter than the shift"):
            create_shift(
                self.session,
                {"date": "2026-12-27", "start": "09:00", "end": "10:00", "break_min": 60, "address": "CBD", "rate": 40},
            )


if __name__ == "__main__":
    unittest.main()
