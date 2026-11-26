import os
import json
import numpy as np
from PIL import Image

# TensorFlow is optional - demo mode used when not available
TF_AVAILABLE = False
try:
    import tensorflow as tf
    TF_AVAILABLE = True
except ImportError:
    pass

# Model paths - relative to this file (backend/)
MODEL_PATH = os.path.join(os.path.dirname(__file__), "models", "crop_disease_model.keras")
CLASS_NAMES_PATH = os.path.join(os.path.dirname(__file__), "models", "class_names.json")

# Demo mode class labels (used until trained model loads)
DEMO_CLASS_NAMES = ["Tomato Early Blight", "Tomato Healthy", "Tomato Late Blight"]

# Load class names from JSON if available
if os.path.exists(CLASS_NAMES_PATH):
    with open(CLASS_NAMES_PATH, "r") as f:
        LOADED_CLASS_NAMES = json.load(f)
else:
    LOADED_CLASS_NAMES = None

# Global CLASS_NAMES - used for predictions, set during model loading
# Exact saved order from class_names.json takes priority
CLASS_NAMES = list(LOADED_CLASS_NAMES) if LOADED_CLASS_NAMES else DEMO_CLASS_NAMES.copy()

# Global model variable - loaded once at startup
_model = None
_model_loaded = False
_model_error = None


def load_model():
    """Load the trained model once at startup.

    Returns the loaded model or None if loading fails.
    Demo mode depends on successful loading, not merely file existence.
    """
    global _model, _model_loaded, _model_error

    # Already loaded
    if _model_loaded:
        return _model

    if not TF_AVAILABLE:
        print("TensorFlow not available. Running in demo mode.")
        _model = None
        _model_loaded = True
        _model_error = "TensorFlow not available"
        return _model

    # Check if trained model file exists
    if not os.path.exists(MODEL_PATH):
        print(f"Model not found at {MODEL_PATH}. Using demo mode.")
        _model = None
        _model_loaded = True
        _model_error = f"Model file not found at {MODEL_PATH}"
        return _model

    try:
        # Load with compile=False - model has its own preprocessing embedded
        _model = tf.keras.models.load_model(MODEL_PATH, compile=False)
        _model_loaded = True
        print(f"Model loaded successfully from {MODEL_PATH}")

        # Override CLASS_NAMES from loaded model's class_names attribute if available
        if hasattr(_model, "class_names") and _model.class_names:
            global CLASS_NAMES
            CLASS_NAMES = _model.class_names
            print(f"Class names from model: {CLASS_NAMES}")
        else:
            # Fall back to class_names.json in exact saved order
            if LOADED_CLASS_NAMES:
                CLASS_NAMES = LOADED_CLASS_NAMES
                print(f"Class names from JSON: {CLASS_NAMES}")

    except Exception as e:
        print(f"Error loading model: {e}")
        _model = None
        _model_loaded = True
        _model_error = str(e)
        # Provide clear error information
        if "compile" in str(e).lower():
            _model_error += " (Note: try loading with compile=False)"


def preprocess_image(image_path: str) -> np.ndarray:
    """Preprocess image for model prediction.

    Feeds the model exactly what it expects:
    - RGB float32 pixels in 0..255 range
    - Resized to 224x224 using bilinear interpolation
    - Normalization is embedded in the model (Rescaling(1/127.5, offset=-1))
    - NO external preprocess_input or division by 255
    """
    if not TF_AVAILABLE:
        # Fallback: basic resizing without TensorFlow preprocessing
        img = Image.open(image_path).convert("RGB")
        img = img.resize((224, 224))
        img_array = np.array(img, dtype=np.float32)
        # Note: without TF, normalization is not applied; model expects 0-255 range
        # but will still produce output; for real use, ensure TF is available
        img_array = np.expand_dims(img_array, axis=0)
        return img_array

    # Load and preprocess image for the model
    img = tf.io.read_file(image_path)
    img = tf.image.decode_image(img, channels=3, dtype=tf.uint8)
    img = tf.image.resize(img, [224, 224], method=tf.image.ResizeMethod.BILINEAR)
    img = tf.cast(img, dtype=tf.float32)
    # Note: DO NOT apply preprocess_input or divide by 255.
    # The model has embedded normalization: Rescaling(1/127.5, offset=-1)
    # expects pixels in 0..255 range and normalizes internally.
    img = tf.expand_dims(img, axis=0)  # Add batch dimension
    return img


def predict(image_path: str) -> dict:
    """Predict disease from image.

    Returns dict with disease_name, confidence, and demo_mode flag.
    Confidence is 0.0 when running in demo mode (AI model not trained).
    """
    model = load_model()

    if model is None:
        # Demo mode - no trained model available
        return {
            "disease_name": "Demo mode — AI model not trained or loaded.",
            "confidence": 0.0,
            "demo_mode": True
        }

    # Real model prediction
    try:
        processed_img = preprocess_image(image_path)
        predictions = model.predict(processed_img, verbose=0)
        class_idx = np.argmax(predictions[0])
        confidence = float(predictions[0][class_idx])

        # Use CLASS_NAMES which may have been updated from loaded model
        # Class order must match exactly what the model was trained with
        disease_name = CLASS_NAMES[class_idx] if class_idx < len(CLASS_NAMES) else "Unknown"

        # Convert confidence to percentage exactly once
        confidence_percent = round(confidence * 100, 2)

        return {
            "disease_name": disease_name,
            "confidence": confidence_percent,
            "demo_mode": False
        }
    except Exception as e:
        print(f"Prediction error: {e}")
        # Fallback to demo mode - never generate substitute predictions
        return {
            "disease_name": "Demo mode — AI model not trained or loaded.",
            "confidence": 0.0,
            "demo_mode": True
        }


def is_demo_mode() -> bool:
    """Check if running in demo mode (no trained model loaded successfully).

    Demo mode depends on whether the model loaded successfully, not
    merely whether its file exists.
    """
    return not _model_loaded or _model is None


def get_model_error() -> str:
    """Return the error message if model loading failed, otherwise empty string."""
    return _model_error or ""