from __future__ import annotations

import math
import base64
import binascii
import threading
import uuid
from datetime import datetime, timezone
from typing import Literal
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
import torch
from PIL import Image
from torchvision.models import mobilenet_v3_small
from torchvision.transforms import Compose, Normalize, ToTensor, Resize
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, HTMLResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict
from pymongo.errors import PyMongoError

from .database import samples_collection
from .clip_analysis import router as clip_analysis_router, frame_observations
from .examflow_api import router as examflow_router

ROOT = Path(__file__).resolve().parents[2]
MODEL_PATH = ROOT / "model" / "exam_proctoring_model.joblib"
STATIC_DIR = ROOT / "backend" / "static"

if not MODEL_PATH.exists():
    raise RuntimeError(f"Model file not found: {MODEL_PATH}")

bundle = joblib.load(MODEL_PATH)
if bundle.get("architecture") != "mobilenet_v3_small":
    raise RuntimeError(f"Unsupported model architecture in {MODEL_PATH}")
MODEL_ARCHITECTURE = bundle["architecture"]
MODEL_LABELS: list[str] = list(bundle["labels"])
MODEL_THRESHOLD = float(bundle.get("threshold", 0.5))
MODEL_IMAGE_SIZE = tuple(bundle.get("image_size", (224, 224)))
MODEL_MEAN = tuple(bundle.get("mean", (0.485, 0.456, 0.406)))
MODEL_STD = tuple(bundle.get("std", (0.229, 0.224, 0.225)))

# The new bundle is a MobileNet checkpoint, not the previous tabular bundle.
# Keep FEATURE_COLS empty so old feature-only endpoints fail explicitly instead
# of accidentally feeding the new image model incompatible input.
FEATURE_COLS: list[str] = []
LABELS: list[str] = MODEL_LABELS
model = mobilenet_v3_small(weights=None)
model.classifier[3] = torch.nn.Linear(model.classifier[3].in_features, len(MODEL_LABELS))
model.load_state_dict({name: torch.as_tensor(value) for name, value in bundle["state_dict"].items()})
model.eval()
image_transform = Compose([
    Resize(MODEL_IMAGE_SIZE),
    ToTensor(),
    Normalize(MODEL_MEAN, MODEL_STD),
])

app = FastAPI(title="Exam Proctoring Model API", version="1.0.0",
              description="Predicts normal or risk_flag from camera images with MobileNetV3.")
app.include_router(clip_analysis_router)
app.include_router(examflow_router)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://jnatchaya.github.io",
        "http://127.0.0.1:5173",
        "http://localhost:5173",
    ],
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


class PredictRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    features: dict[str, Any]


class FrameRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    image: str


class DatasetRequest(FrameRequest):
    label: Literal["normal", "suspicious", "cheating"]
    session_id: str
    details: str = ""
    captured_at: str
    consent: Literal[True]


_extract_lock = threading.Lock()
_face_extractor = None


def extract_observations(frame: np.ndarray) -> dict[str, Any]:
    """Run face, hand, and object detectors without repeating image classification."""
    global _face_extractor
    try:
        import cv2
        from . import extractor
    except ImportError as exc:
        raise HTTPException(status_code=503, detail=f"Install webcam dependencies: {exc}") from exc
    if frame is None or frame.shape[0] * frame.shape[1] > 12_000_000:
        raise HTTPException(status_code=422, detail="Invalid or oversized image.")
    paths = [Path(extractor.MODEL_DIR) / name for name in ("face_landmarker.task", "hand_landmarker.task", "yolov8s.pt")]
    missing = [path.name for path in paths if not path.is_file()]
    if missing:
        raise HTTPException(status_code=503, detail=f"Missing model files: {', '.join(missing)}. See README webcam setup.")
    with _extract_lock:
        if _face_extractor is None:
            _face_extractor = extractor.FaceExtractor()
        if extractor.YOLO_MODEL is None:
            extractor.YOLO_MODEL = extractor.YOLO(str(paths[2]))
        frame = extractor._resize(frame, 960)
        record = _face_extractor(frame)
        face_box = [record[f"face_{k}"] for k in ("x1", "y1", "x2", "y2")] if record["n_faces"] else None
        record.update(extractor.detect_objects(frame, face_box))

    # Require both detectors to agree so a face-like image or YOLO box alone
    # does not trigger a multi-person alert.
    record["flag_multi_person"] = int(
        record["n_faces"] >= 2 and record["n_person"] >= 2
    )
    for name in extractor.OBJ_CANON:
        if name != "person":
            record[f"flag_{name}"] = int(record[f"{name}_conf"] > 0)
    record["flag_no_face"] = int(record["n_faces"] == 0)
    if record["n_faces"]:
        yaw_dev = abs(record["yaw"] - (-0.01432515541))
        # Calibrated for webcams that are not perfectly centered. Small
        # side-facing angles should not become alerts by themselves.
        record["flag_look_away_strong"] = int(yaw_dev > 0.35)
        record["flag_look_away"] = int(0.22 < yaw_dev <= 0.35)
        record["flag_head_pitch"] = int(abs(record["pitch"] - 0.54439491035) > 0.07)
        if math.isfinite(record["gaze_h"]):
            record["flag_gaze_away"] = int(abs(record["gaze_h"] - 0.50943788885) > 0.12)
    record["flag_talking"] = None
    record["flag_hand_mouth"] = int(record["hand_near_mouth"])
    record["flag_hand_face"] = int(record["hand_near_face"] and not record["hand_near_mouth"])
    return {"observations": frame_observations(record), "objects": record["objects_json"]}


@app.post("/api/extract-frame")
def extract_frame(request: FrameRequest) -> dict[str, Any]:
    """Analyze one JPEG frame with MobileNet and return observations."""
    prefix = "data:image/jpeg;base64,"
    if not request.image.startswith(prefix) or len(request.image) > 4_000_000:
        raise HTTPException(status_code=422, detail="Expected a JPEG data URL under 3 MB.")
    try:
        image_bytes = base64.b64decode(request.image[len(prefix):], validate=True)
    except (binascii.Error, ValueError):
        raise HTTPException(status_code=422, detail="Invalid base64 image.")
    try:
        import cv2
    except ImportError as exc:
        raise HTTPException(status_code=503, detail=f"Install webcam dependencies: {exc}") from exc
    frame = cv2.imdecode(np.frombuffer(image_bytes, dtype=np.uint8), cv2.IMREAD_COLOR)
    if frame is None or frame.shape[0] * frame.shape[1] > 12_000_000:
        raise HTTPException(status_code=422, detail="Invalid or oversized image.")
    prediction = predict_image(frame)
    extracted = extract_observations(frame)
    return {"features": {}, "prediction": prediction["prediction"],
            "probabilities": prediction["probabilities"],
            "observations": extracted["observations"], "objects": extracted["objects"],
            "note": "MobileNet image prediction plus single-frame observations; talking requires a temporal window."}


def predict_image(frame: np.ndarray) -> dict[str, Any]:
    """Run the bundled MobileNet checkpoint on one OpenCV BGR frame."""
    import cv2

    rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
    image = Image.fromarray(rgb)
    tensor = image_transform(image).unsqueeze(0)
    with torch.inference_mode():
        probabilities_raw = torch.softmax(model(tensor), dim=1)[0].tolist()
    probabilities = {label: float(value) for label, value in zip(MODEL_LABELS, probabilities_raw)}
    risk_probability = probabilities.get("risk_flag", max(probabilities_raw))
    prediction = "risk_flag" if risk_probability >= MODEL_THRESHOLD else "normal"
    return {"prediction": prediction, "probabilities": probabilities}


def validate_features(features: dict[str, Any]) -> tuple[pd.DataFrame, int]:
    expected = set(FEATURE_COLS)
    given = set(features)
    missing = sorted(expected - given)
    extra = sorted(given - expected)
    if missing or extra:
        details = []
        if missing:
            details.append(f"Missing {len(missing)} feature(s): {', '.join(missing[:8])}")
        if extra:
            details.append(f"Unknown {len(extra)} feature(s): {', '.join(extra[:8])}")
        raise HTTPException(status_code=422, detail="; ".join(details))

    values: dict[str, float] = {}
    supplied = 0
    for name in FEATURE_COLS:
        value = features[name]
        if value is None:
            values[name] = np.nan
            continue
        if isinstance(value, bool):
            values[name] = float(value)
            supplied += 1
            continue
        if not isinstance(value, (int, float)):
            raise HTTPException(status_code=422, detail=f"Feature '{name}' must be a number, boolean, or null.")
        if not math.isfinite(float(value)):
            raise HTTPException(status_code=422, detail=f"Feature '{name}' must be finite.")
        values[name] = float(value)
        supplied += 1

    if supplied < 10:
        raise HTTPException(status_code=422, detail="At least 10 populated feature values are required. Provide extracted frame features, not an empty template.")
    return pd.DataFrame([values], columns=FEATURE_COLS), len(FEATURE_COLS) - supplied


@app.post("/api/dataset")
def save_dataset_sample(request: DatasetRequest) -> dict[str, str]:
    session_id = request.session_id.strip()
    if not session_id or len(session_id) > 100 or len(request.details) > 500 or len(request.captured_at) > 50:
        raise HTTPException(status_code=422, detail="Provide a session ID (1–100 characters) and details under 500 characters.")
    extracted = extract_frame(FrameRequest(image=request.image))
    sample_id = uuid.uuid4().hex
    sample = {"_id": sample_id, "id": sample_id, "session_id": session_id, "label": request.label,
              "details": request.details.strip(), "captured_at": request.captured_at,
              "saved_at": datetime.now(timezone.utc).isoformat(), "image": request.image,
              "features": extracted["features"], "prediction": extracted["prediction"],
              "probabilities": extracted["probabilities"], "extraction_note": extracted["note"]}
    try:
        samples_collection().insert_one(sample)
    except (PyMongoError, RuntimeError) as exc:
        raise HTTPException(status_code=503, detail="MongoDB is unavailable or not configured. Check server logs and database settings.") from exc
    return {"id": sample_id, "message": "Saved to MongoDB for later review and training."}


@app.get("/api/health")
def health() -> dict[str, Any]:
    return {"status": "ok", "model_loaded": True, "model": MODEL_ARCHITECTURE,
            "labels": LABELS, "image_size": MODEL_IMAGE_SIZE}


@app.get("/api/schema")
def schema() -> dict[str, Any]:
    return {"features": [], "labels": LABELS, "required_feature_count": 0,
            "input": "JPEG image data URL", "image_size": MODEL_IMAGE_SIZE,
            "threshold": MODEL_THRESHOLD}


@app.post("/api/predict")
def predict(request: PredictRequest) -> dict[str, Any]:
    raise HTTPException(status_code=410, detail="The active model accepts images, not tabular features. Use /api/extract-frame or /analyze.")


if STATIC_DIR.exists():
    app.mount("/assets", StaticFiles(directory=STATIC_DIR / "assets"), name="assets")


@app.get("/", include_in_schema=False)
def frontend() -> Any:
    index = STATIC_DIR / "index.html"
    if index.exists():
        return FileResponse(index)
    return HTMLResponse("<h2>Frontend not built yet</h2><p>Run <code>npm install</code> and <code>npm run build</code> in the frontend folder.</p>", status_code=503)


@app.get("/{path:path}", include_in_schema=False)
def spa_fallback(path: str) -> Any:
    candidate = STATIC_DIR / path
    if candidate.is_file():
        return FileResponse(candidate)
    index = STATIC_DIR / "index.html"
    if index.exists():
        return FileResponse(index)
    raise HTTPException(status_code=404, detail="Not found")
