import importlib.util
from pathlib import Path
import shutil
import sqlite3
import tempfile
import unittest


class PlantTimelineTests(unittest.TestCase):
    def test_list_counts_and_latest_pair_follow_assignments(self):
        with tempfile.TemporaryDirectory() as directory:
            # The database module initializes scans.db beside its source on import.
            path = shutil.copy(Path(__file__).with_name("database.py"), directory)
            spec = importlib.util.spec_from_file_location("timeline_database", path)
            db = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(db)

            first = db.create_plant("First")
            second = db.create_plant("Second")
            scans = [db.save_scan(f"leaf-{i}.jpg", "Tomato Healthy", 93.5) for i in range(3)]
            with sqlite3.connect(db.DB_PATH) as connection:
                connection.execute("UPDATE scans SET created_at = '2026-01-01 12:00:00'")

            def counts():
                return {p["id"]: p["scans_count"] for p in db.get_all_plants()}

            self.assertEqual(counts(), {first: 0, second: 0})
            for scan in scans:
                db.assign_scan_to_plant(scan, first)
            self.assertEqual(counts(), {first: 3, second: 0})
            latest_pair = [s["id"] for s in db.get_scans_by_plant(first)[:2]]
            self.assertEqual(latest_pair, [scans[2], scans[1]])

            db.assign_scan_to_plant(scans[1], second)
            self.assertEqual(counts(), {first: 2, second: 1})
            db.unassign_scan(scans[1])
            self.assertEqual(counts(), {first: 2, second: 0})
            self.assertEqual(db.get_scan_by_id(scans[1])["image_path"], "leaf-1.jpg")
