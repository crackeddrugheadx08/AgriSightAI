from fastapi import FastAPI, File, UploadFile, HTTPException, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
import os
import shutil
from datetime import datetime
from typing import List
import uuid

from database import save_scan, get_all_scans, get_scan_by_id, delete_scan
from model import predict, is_demo_mode

app = FastAPI(title="AgriSightAI API", version="1.0.0")


@app.on_event("startup")
def startup_event():
    """Load the model at startup."""
    from model import load_model
    load_model()


# CORS configuration for frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Create uploads directory if not exists
UPLOAD_DIR = os.path.join(os.path.dirname(__file__), "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)

# Allowed file extensions
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png"}

def is_allowed_file(filename: str) -> bool:
    """Check if file extension is allowed."""
    ext = os.path.splitext(filename.lower())[1]
    return ext in ALLOWED_EXTENSIONS

@app.get("/")
async def root():
    """Health check endpoint."""
    return {
        "message": "AgriSightAI API is running",
        "demo_mode": is_demo_mode(),
        "version": "1.0.0"
    }

@app.post("/predict")
async def predict_disease(file: UploadFile = File(...)):
    """
    Upload an image and get disease prediction.
    """
    # Validate file
    if not file.filename:
        raise HTTPException(status_code=400, detail="No file provided")

    if not is_allowed_file(file.filename):
        raise HTTPException(
            status_code=400,
            detail="Invalid file format. Only JPG, JPEG, and PNG are allowed."
        )

    # Save uploaded file
    file_ext = os.path.splitext(file.filename)[1].lower()
    unique_filename = f"{uuid.uuid4().hex}{file_ext}"
    file_path = os.path.join(UPLOAD_DIR, unique_filename)

    try:
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to save file: {str(e)}")

    # Run prediction
    try:
        result = predict(file_path)
    except Exception as e:
        # Clean up file on prediction error
        if os.path.exists(file_path):
            os.remove(file_path)
        raise HTTPException(status_code=500, detail=f"Prediction failed: {str(e)}")

    # Save to database
    scan_id = save_scan(
        image_path=unique_filename,
        disease_name=result["disease_name"],
        confidence=result["confidence"]
    )

    return {
        "id": scan_id,
        "image_path": unique_filename,
        "disease_name": result["disease_name"],
        "confidence": result["confidence"],
        "demo_mode": result.get("demo_mode", False),
        "message": "Analysis complete"
    }

@app.get("/history")
async def get_history():
    """Get all scan history."""
    scans = get_all_scans()
    # Add full image URLs
    for scan in scans:
        scan["image_url"] = f"/uploads/{scan['image_path']}"
    return {"scans": scans}

@app.get("/history/{scan_id}")
async def get_scan(scan_id: int):
    """Get a specific scan by ID."""
    scan = get_scan_by_id(scan_id)
    if not scan:
        raise HTTPException(status_code=404, detail="Scan not found")
    scan["image_url"] = f"/uploads/{scan['image_path']}"
    return scan

@app.delete("/history/{scan_id}")
async def delete_scan_endpoint(scan_id: int):
    """Delete a scan by ID."""
    scan = get_scan_by_id(scan_id)
    if not scan:
        raise HTTPException(status_code=404, detail="Scan not found")

    # Delete image file
    image_path = os.path.join(UPLOAD_DIR, scan["image_path"])
    if os.path.exists(image_path):
        os.remove(image_path)

    # Delete from database
    success = delete_scan(scan_id)
    if not success:
        raise HTTPException(status_code=500, detail="Failed to delete scan")

    return {"message": "Scan deleted successfully"}

# Serve uploaded images
app.mount("/uploads", StaticFiles(directory=UPLOAD_DIR), name="uploads")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)