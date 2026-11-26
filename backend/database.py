import sqlite3
import os
from datetime import datetime
from typing import List, Dict, Optional

# Database file path
DB_PATH = os.path.join(os.path.dirname(__file__), "scans.db")

def init_db():
    """Initialize the database and create the scans table if it doesn't exist."""
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS scans (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            image_path TEXT NOT NULL,
            disease_name TEXT NOT NULL,
            confidence REAL NOT NULL,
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
        SELECT id, image_path, disease_name, confidence, created_at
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

# Initialize database on import
init_db()