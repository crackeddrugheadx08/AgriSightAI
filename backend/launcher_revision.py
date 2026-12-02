"""Identify the backend snapshot loaded by the Mac launcher."""

import hashlib
from pathlib import Path


def backend_revision():
    backend = Path(__file__).resolve().parent
    digest = hashlib.sha256(str(backend).encode())
    for name in ("launcher_revision.py", "serve.py", "main.py", "ask_agrisight.py",
                 "ask_research.py", "ask_sources.json", "database.py", "model.py"):
        digest.update((backend / name).read_bytes())
    return digest.hexdigest()


def current_api(health, revision):
    return (
        health.get("message") == "AgriSightAI API is running"
        and health.get("demo_mode") is False
        and health.get("backend_revision") == revision
    )
