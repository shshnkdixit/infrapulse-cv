from typing import Literal

from pydantic import BaseModel, Field

DamageCategory = Literal[
    "pothole",
    "road_crack",
    "broken_surface",
    "waterlogging",
    "damaged_manhole",
    "road_subsidence",
    "drainage_damage",
    "other_hazard",
]

Severity = Literal["low", "medium", "high", "critical"]


class BoundingBox(BaseModel):
    """Pixel coordinates in the decoded, EXIF-corrected image."""

    x_min: float
    y_min: float
    x_max: float
    y_max: float


class Detection(BaseModel):
    category: DamageCategory
    raw_label: str
    confidence: float = Field(ge=0, le=1)
    bbox: BoundingBox
    area_ratio: float = Field(description="Detected box area divided by image area")
    severity: Severity
    severity_basis: str = Field(description="How the severity heuristic was derived")


class ImageSignals(BaseModel):
    """Cheap forensic signals. None of these prove or disprove authenticity."""

    width: int
    height: int
    bytes: int
    media_type: str
    exif_present: bool
    exif_camera_make: str | None = None
    exif_camera_model: str | None = None
    exif_software: str | None = None
    exif_datetime: str | None = None
    gps_present: bool = False
    blur_laplacian: float
    mean_brightness: float
    edge_density: float
    looks_like_screenshot: bool
    software_flags: list[str] = []


class PredictResponse(BaseModel):
    model_loaded: bool
    model_version: str | None
    severity_model: Literal["heuristic"] = "heuristic"
    detections: list[Detection]
    primary: Detection | None
    image_signals: ImageSignals
    inference_ms: float
    notes: list[str] = []


class HealthResponse(BaseModel):
    status: Literal["ok", "degraded"]
    service_version: str
    model_loaded: bool
    model_version: str | None
    dataset: str | None
    metrics: dict | None
    weights_path_configured: bool


class ModelInfoResponse(BaseModel):
    loaded: bool
    version: str | None
    dataset: str | None
    trained_at: str | None
    metrics: dict | None
    classes: dict[str, str]
    weights_path_configured: bool
    notes: list[str] = []
