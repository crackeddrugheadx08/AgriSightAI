import sqlite3
import os
from datetime import datetime
from typing import List, Dict, Optional

class NotFoundError(Exception):
    """Raised when a resource is not found in the database."""
    pass

# Database file path
DB_PATH = os.path.join(os.path.dirname(__file__), "scans.db")

def init_db():
    """Initialize the database and create tables if they don't exist."""
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()

    # Create scans table (existing)
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS scans (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            image_path TEXT NOT NULL,
            disease_name TEXT NOT NULL,
            confidence REAL NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)

    # Add plant_id column to scans if not exists (additive migration)
    cursor.execute("PRAGMA table_info(scans)")
    columns = [row[1] for row in cursor.fetchall()]
    if 'plant_id' not in columns:
        cursor.execute("ALTER TABLE scans ADD COLUMN plant_id INTEGER REFERENCES plants(id) ON DELETE SET NULL")

    # Create plants table (new)
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS plants (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            variety TEXT,
            location TEXT,
            planted_date TEXT,
            notes TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)

    conn.commit()
    conn.close()

def save_scan(image_path: str, disease_name: str, confidence: float | None) -> int:
    """Save a new scan to the database."""
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()

    cursor.execute("""
        INSERT INTO scans (image_path, disease_name, confidence)
        VALUES (?, ?, ?)
    """, (image_path, disease_name, confidence))

    scan_id = cursor.lastrowid
    conn.commit()
    conn.close()

    return scan_id

def get_all_scans() -> List[Dict]:
    """Get all scans from the database, ordered by most recent first."""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()

    cursor.execute("""
        SELECT id, image_path, disease_name, confidence, created_at
        FROM scans
        ORDER BY created_at DESC
    """)

    rows = cursor.fetchall()
    conn.close()

    return [dict(row) for row in rows]

def get_scan_by_id(scan_id: int) -> Optional[Dict]:
    """Get a specific scan by ID."""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()

    cursor.execute("""
        SELECT id, image_path, disease_name, confidence, created_at, plant_id
        FROM scans
        WHERE id = ?
    """, (scan_id,))

    row = cursor.fetchone()
    conn.close()

    return dict(row) if row else None

def delete_scan(scan_id: int) -> bool:
    """Delete a scan by ID."""
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()

    cursor.execute("DELETE FROM scans WHERE id = ?", (scan_id,))

    deleted = cursor.rowcount > 0
    conn.commit()
    conn.close()

    return deleted

# --- Plants CRUD (v1: create, list, lookup only) ---

def create_plant(name: str, location: str | None = None) -> int:
    """Create a new plant and return its ID. Only name and optional location for v1."""
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()

    cursor.execute("""
        INSERT INTO plants (name, location)
        VALUES (?, ?)
    """, (name, location))

    plant_id = cursor.lastrowid
    conn.commit()
    conn.close()

    return plant_id


def get_all_plants() -> List[Dict]:
    """Get all plants, ordered by most recent first."""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()

    cursor.execute("""
        SELECT plants.id, plants.name, plants.location, plants.created_at,
               COUNT(scans.id) AS scans_count
        FROM plants
        LEFT JOIN scans ON scans.plant_id = plants.id
        GROUP BY plants.id
        ORDER BY plants.created_at DESC, plants.id DESC
    """)

    rows = cursor.fetchall()
    conn.close()

    return [dict(row) for row in rows]


def get_plant_by_id(plant_id: int) -> Optional[Dict]:
    """Get a specific plant by ID."""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()

    cursor.execute("""
        SELECT id, name, location, created_at
        FROM plants
        WHERE id = ?
    """, (plant_id,))

    row = cursor.fetchone()
    conn.close()

    return dict(row) if row else None


# --- Scan Assignment ---

def assign_scan_to_plant(scan_id: int, plant_id: int) -> bool:
    """Assign a scan to a plant. Uses FK constraint with transaction."""
    conn = sqlite3.connect(DB_PATH)
    conn.execute("PRAGMA foreign_keys = ON")
    cursor = conn.cursor()

    # Verify plant exists
    cursor.execute("SELECT 1 FROM plants WHERE id = ?", (plant_id,))
    if not cursor.fetchone():
        conn.close()
        raise NotFoundError(f"Plant with id {plant_id} not found")

    # Verify scan exists
    cursor.execute("SELECT 1 FROM scans WHERE id = ?", (scan_id,))
    if not cursor.fetchone():
        conn.close()
        raise NotFoundError(f"Scan with id {scan_id} not found")

    cursor.execute("UPDATE scans SET plant_id = ? WHERE id = ?", (plant_id, scan_id))

    assigned = cursor.rowcount > 0
    conn.commit()
    conn.close()

    return assigned


def create_plant_and_assign_scan(scan_id: int, name: str, location: str | None = None) -> int:
    """Create a plant and assign the scan in one transaction. Rollback on failure."""
    conn = sqlite3.connect(DB_PATH)
    conn.execute("PRAGMA foreign_keys = ON")
    cursor = conn.cursor()

    try:
        # Verify scan exists first
        cursor.execute("SELECT 1 FROM scans WHERE id = ?", (scan_id,))
        if not cursor.fetchone():
            raise NotFoundError(f"Scan with id {scan_id} not found")

        # Create plant
        cursor.execute("INSERT INTO plants (name, location) VALUES (?, ?)", (name, location))
        plant_id = cursor.lastrowid

        # Assign scan to new plant
        cursor.execute("UPDATE scans SET plant_id = ? WHERE id = ?", (plant_id, scan_id))
        if cursor.rowcount == 0:
            raise NotFoundError(f"Failed to assign scan {scan_id}")

        conn.commit()
        return plant_id
    except NotFoundError:
        conn.rollback()
        raise
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def unassign_scan(scan_id: int) -> bool:
    """Remove plant assignment from a scan."""
    conn = sqlite3.connect(DB_PATH)
    conn.execute("PRAGMA foreign_keys = ON")
    cursor = conn.cursor()

    cursor.execute("UPDATE scans SET plant_id = NULL WHERE id = ?", (scan_id,))

    unassigned = cursor.rowcount > 0
    conn.commit()
    conn.close()

    return unassigned


def get_scans_by_plant(plant_id: int) -> List[Dict]:
    """Get all scans assigned to a specific plant, ordered by most recent first."""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()

    cursor.execute("""
        SELECT id, image_path, disease_name, confidence, created_at, plant_id
        FROM scans
        WHERE plant_id = ?
        ORDER BY created_at DESC, id DESC
    """, (plant_id,))

    rows = cursor.fetchall()
    conn.close()

    return [dict(row) for row in rows]


# Initialize database on import
init_db()
