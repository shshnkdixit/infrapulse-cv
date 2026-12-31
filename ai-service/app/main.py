from __future__ import annotations

import hmac
import time

from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, UploadFile
from fastapi.responses import JSONResponse

from .config import get_settings
from .detector import ModelNotLoaded, get_detector
from .preprocess import analyse_signals, open_image
from .schemas import HealthResponse, ModelInfoResponse, PredictResponse

settings = get_settings()
detector = get_detector(settings)


def require_service_token(authorization: str | None = Header(default=None)) -> None:
    """Optional shared-secret guard for the inference endpoints.

    Enforced only when AI_SERVICE_TOKEN is set on the service. The Next.js app
    sends the same value from its own AI_SERVICE_TOKEN variable. /health stays
    open so platform liveness probes keep working.
    """
    expected = settings.ai_service_token
    if not expected:
        return
    provided = ""
    if authorization and authorization.lower().startswith("bearer "):
        provided = authorization[7:].strip()
    if not provided or not hmac.compare_digest(provided, expected):
        raise HTTPException(status_code=401, detail="invalid_service_token")

app = FastAPI(
    title="InfraPulse Road Damage AI Service",
    description=(
        "YOLO-based road damage detection plus advisory image-forensic signals. "
        "Returns 503 model_not_loaded until trained weights are configured; "
        "it never fabricates detections."
    ),
    version=settings.service_version,
)


def _read_upload(upload: UploadFile) -> bytes:
    media_type = (upload.content_type or "").split(";")[0].strip().lower()
    if media_type not in settings.allowed_media_types:
        raise HTTPException(status_code=415, detail=f"Unsupported media type: {upload.content_type}")
    data = upload.file.read(settings.max_upload_bytes + 1)
    if len(data) == 0:
        raise HTTPException(status_code=400, detail="Empty upload")
    if len(data) > settings.max_upload_bytes:
        raise HTTPException(status_code=413, detail="Image exceeds the 12 MB limit")
    return data


@app.get("/health", response_model=HealthResponse)
def health() -> HealthResponse:
    status = detector.status()
    return HealthResponse(
        status="ok" if status["loaded"] else "degraded",
        service_version=settings.service_version,
        model_loaded=status["loaded"],
        model_version=status["version"],
        dataset=status["dataset"],
        metrics=status["metrics"],
        weights_path_configured=detector.weights_configured,
    )


@app.get("/model", response_model=ModelInfoResponse, dependencies=[Depends(require_service_token)])
def model_info() -> ModelInfoResponse:
    status = detector.status()
    notes: list[str] = []
    if not status["loaded"]:
        notes.append(status["error"] or "No trained weights are loaded.")
        notes.append(
            "Train a detector with training/train_yolo.py on a licensed dataset and point MODEL_WEIGHTS at the weights file."
        )
    return ModelInfoResponse(
        loaded=status["loaded"],
        version=status["version"],
        dataset=status["dataset"],
        trained_at=detector._registry.get("active_trained_at"),
        metrics=status["metrics"],
        classes=status["classes"],
        weights_path_configured=detector.weights_configured,
        notes=notes,
    )


@app.post("/predict", response_model=PredictResponse, dependencies=[Depends(require_service_token)])
def predict(
    image: UploadFile = File(...),
    conf: float | None = Form(default=None),
    file_name: str = Form(default=""),
) -> PredictResponse:
    data = _read_upload(image)
    try:
        decoded = open_image(data)
    except Exception as error:  # noqa: BLE001 - malformed upload from a client
        raise HTTPException(status_code=422, detail=f"Could not decode image: {error}") from error

    signals = analyse_signals(decoded, data, image.content_type or "", file_name or image.filename or "")
    started = time.perf_counter()

    try:
        detections, version = detector.detect(decoded, conf_threshold=conf)
    except ModelNotLoaded as error:
        raise HTTPException(status_code=503, detail=str(error)) from error

    elapsed_ms = (time.perf_counter() - started) * 1000
    primary = detections[0] if detections else None
    notes = ["Severity is estimated from bounding-box area; it is not a trained severity classifier."]
    if not detections:
        notes.append("No supported damage class exceeded the confidence threshold.")

    return PredictResponse(
        model_loaded=True,
        model_version=version,
        detections=detections,
        primary=primary,
        image_signals=signals,
        inference_ms=round(elapsed_ms, 1),
        notes=notes,
    )


@app.exception_handler(ModelNotLoaded)
def model_not_loaded_handler(_request, error: ModelNotLoaded) -> JSONResponse:
    return JSONResponse(status_code=503, content={"detail": str(error), "code": "model_not_loaded"})
