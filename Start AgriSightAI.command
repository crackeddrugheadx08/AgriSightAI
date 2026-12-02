#!/bin/bash

cd "$(dirname "$0")" || exit 1

PYTHON="$PWD/.venv-inference/bin/python"

if [ ! -x "$PYTHON" ]; then
    echo "Python 3.11 was not found at $PYTHON"
    read -r -p "Press Enter to close..."
    exit 1
fi

"$PYTHON" - "$PWD" <<'PYTHON_CODE'
import json
import getpass
import os
import socket
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

project = Path(sys.argv[1])
sys.path.insert(0, str(project / "backend"))
from launcher_revision import backend_revision, current_api

expected_revision = backend_revision()
website = "http://127.0.0.1:8000/"
process = None


def ready():
    try:
        with urllib.request.urlopen(
            website + "api/", timeout=2
        ) as response:
            data = json.load(response)

        if not current_api(data, expected_revision):
            return False

        with urllib.request.urlopen(
            website + "api/plants", timeout=2
        ) as response:
            return isinstance(json.load(response).get("plants"), list)
    except Exception:
        return False


try:
    required = [
        project / "backend" / "serve.py",
        project / "backend" / "models" / "crop_disease_model.keras",
        project / "backend" / "models" / "class_names.json",
        project / "frontend" / "dist" / "index.html",
    ]

    for path in required:
        if not path.is_file():
            raise RuntimeError(f"Required file is missing:\n{path}")

    if ready():
        print("AgriSightAI is already running.")
        subprocess.run(["open", website], check=True)
        print("Keep its existing server terminal open.")

    else:
        with socket.socket() as connection:
            connection.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            try:
                connection.bind(("127.0.0.1", 8000))
            except OSError as error:
                raise RuntimeError(
                    f"Could not bind port 8000: {error}.\n"
                    "If an older AgriSightAI server is running, stop it and relaunch."
                ) from error

        server_env = os.environ.copy()
        if not server_env.get("GEMINI_API_KEY"):
            try:
                with open("/dev/tty", "w") as terminal:
                    key = getpass.getpass("Gemini API key (hidden, Enter to skip): ", stream=terminal)
                if key.strip():
                    server_env["GEMINI_API_KEY"] = key.strip()
            except (OSError, EOFError):
                pass

        print("Starting AgriSightAI. Waiting for the model to load...")

        process = subprocess.Popen(
            [
                sys.executable,
                "-m",
                "uvicorn",
                "serve:app",
                "--host",
                "127.0.0.1",
                "--port",
                "8000",
            ],
            cwd=project / "backend",
            env=server_env,
        )

        deadline = time.monotonic() + 120

        while not ready():
            if process.poll() is not None:
                raise RuntimeError(
                    "The server stopped during startup. See the error above."
                )

            if time.monotonic() > deadline:
                raise RuntimeError(
                    "Startup took longer than two minutes. See the logs above."
                )

            time.sleep(1)

        if process.poll() is not None:
            raise RuntimeError("The server stopped unexpectedly.")

        print("\nREADY: " + website)
        print("Keep this window open while using the app.")
        print("Press Control+C here to stop the app.\n")

        subprocess.run(["open", website], check=True)

        process.wait()
        raise RuntimeError("The server stopped. See the logs above.")

except KeyboardInterrupt:
    print("\nStopping AgriSightAI...")

except Exception as error:
    print(f"\nSTARTUP ERROR: {error}")

finally:
    if process is not None and process.poll() is None:
        process.terminate()

        try:
            process.wait(timeout=10)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait()

print("\nPress Enter to close this window...")
try:
    with open("/dev/tty") as terminal:
        terminal.readline()
except OSError:
    pass
PYTHON_CODE
