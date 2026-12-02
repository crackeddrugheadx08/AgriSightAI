from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from main import app as backend_api
from model import load_model, is_demo_mode, get_model_error


PROJECT_DIR = Path(__file__).resolve().parent.parent
FRONTEND_DIR = PROJECT_DIR / "frontend" / "dist"
INDEX_FILE = FRONTEND_DIR / "index.html"


@asynccontextmanager
async def lifespan(app):
    if not INDEX_FILE.is_file():
        raise RuntimeError(
            "Website build missing. Run npm run build in frontend."
        )

    load_model()

    if is_demo_mode():
        reason = get_model_error() or "Model did not load."
        raise RuntimeError(f"Cannot start analysis server: {reason}")

    print("AgriSightAI website and model are ready.")
    yield


app = FastAPI(
    title="AgriSightAI",
    lifespan=lifespan,
    docs_url=None,
    redoc_url=None,
    openapi_url=None,
)

# Existing backend endpoints now live under /api.
app.mount("/api", backend_api)


# These website pages must also work when refreshed.
@app.get("/", include_in_schema=False)
@app.get("/detection", include_in_schema=False)
@app.get("/history", include_in_schema=False)
@app.get("/results/{scan_id}", include_in_schema=False)
@app.get("/my-plants", include_in_schema=False)
@app.get("/my-plants/{plant_id}", include_in_schema=False)
async def website():
    return FileResponse(
        INDEX_FILE,
        headers={"Cache-Control": "no-cache"},
    )


# Serve the built JavaScript, CSS, and other public files.
app.mount(
    "/",
    StaticFiles(directory=str(FRONTEND_DIR), check_dir=False),
    name="frontend",
)
