from __future__ import annotations

import json
import threading
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from PIL import Image

from .config import Settings, resolve_path
from .schemas import BoundingBox, Detection, Severity


class ModelNotLoaded(RuntimeError):
    """Raised when no trained weights are configured; never replaced with fake output."""


# RDD2022 (Road Damage Dataset 2022) class names -> InfraPulse categories.
RDD2022_CLASS_MAP: dict[str, str] = {
    "D00": "road_crack",  # longitudinal crack
    "D10": "road_crack",  # transverse crack
    "D20": "road_crack",  # alligator crack
    "D40": "pothole",  # pothole
    "D43": "other_hazard",  # white line blur
    "D44": "other_hazard",  # crosswalk blur
}

# Alternate label sets produced by public pothole detectors.
GENERIC_CLASS_MAP: dict[str, str] = {
    "pothole": "pothole",
    "potholes": "pothole",
    "crack": "road_crack",
    "road_crack": "road_crack",
    "alligator_crack": "road_crack",
    "longitudinal_crack": "road_crack",
    "transverse_crack": "road_crack",
    "manhole": "damaged_manhole",
    "broken_surface": "broken_surface",
    "waterlogging": "waterlogging",
}


def map_label(raw: str) -> str | None:
    key = raw.strip()
    if key in RDD2022_CLASS_MAP:
        return RDD2022_CLASS_MAP[key]
    lowered = key.lower().replace(" ", "_").replace("-", "_")
    if lowered in GENERIC_CLASS_MAP:
        return GENERIC_CLASS_MAP[lowered]
    for token, category in GENERIC_CLASS_MAP.items():
        if token in lowered:
            return category
    return None


def severity_from_area(area_ratio: float) -> tuple[Severity, str]:
    """Documented heuristic based on the share of the frame a defect covers.

    This is a geometric heuristic, not a trained severity classifier. The API
    reports `severity_model = "heuristic"` so callers never present it as a
    model prediction.
    """
    if area_ratio >= 0.12:
        return "critical", f"defect covers {area_ratio:.1%} of the frame (>= 12%)"
    if area_ratio >= 0.05:
        return "high", f"defect covers {area_ratio:.1%} of the frame (5-12%)"
    if area_ratio >= 0.015:
        return "medium", f"defect covers {area_ratio:.1%} of the frame (1.5-5%)"
    return "low", f"defect covers {area_ratio:.1%} of the frame (< 1.5%)"


@dataclass
class LoadedModel:
    model: Any
    version: str
    dataset: str | None
    metrics: dict | None
    classes: dict[int, str]


class RoadDamageDetector:
    """Thread-safe wrapper around a YOLO detector with a version registry."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self._lock = threading.Lock()
        self._model: LoadedModel | None = None
        self._load_error: str | None = None
        self._registry = self._read_registry()

    # ---------------------------------------------------------------- internals
    def _read_registry(self) -> dict[str, Any]:
        path = resolve_path(self.settings.model_registry)
        if not path.exists():
            return {}
        try:
            return json.loads(path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            return {}

    def _ensure_loaded(self) -> LoadedModel:
        if self._model is not None:
            return self._model
        with self._lock:
            if self._model is not None:
                return self._model
            if not self.settings.model_weights:
                self._load_error = "MODEL_WEIGHTS is not configured on the AI service"
                raise ModelNotLoaded(self._load_error)
            weights = resolve_path(self.settings.model_weights)
            if not weights.exists():
                self._load_error = f"Model weights not found at {weights}"
                raise ModelNotLoaded(self._load_error)
            try:
                from ultralytics import YOLO  # imported lazily: heavy dependency
            except ImportError as error:  # pragma: no cover - environment dependent
                self._load_error = f"ultralytics is not installed: {error}"
                raise ModelNotLoaded(self._load_error) from error

            model = YOLO(str(weights))
            names = getattr(model, "names", {}) or {}
            active = self._registry.get("active")
            entry = self._registry.get("models", {}).get(active, {}) if active else {}
            self._model = LoadedModel(
                model=model,
                version=entry.get("version") or weights.stem,
                dataset=entry.get("dataset"),
                metrics=entry.get("metrics"),
                classes={int(k): str(v) for k, v in names.items()},
            )
            return self._model

    # ------------------------------------------------------------------ public
    @property
    def weights_configured(self) -> bool:
        return bool(self.settings.model_weights)

    def status(self) -> dict[str, Any]:
        try:
            loaded = self._ensure_loaded()
            return {
                "loaded": True,
                "version": loaded.version,
                "dataset": loaded.dataset,
                "metrics": loaded.metrics,
                "classes": {str(k): v for k, v in loaded.classes.items()},
                "error": None,
            }
        except ModelNotLoaded as error:
            return {
                "loaded": False,
                "version": None,
                "dataset": None,
                "metrics": None,
                "classes": {},
                "error": str(error),
            }

    def detect(self, image: Image.Image, conf_threshold: float | None = None) -> tuple[list[Detection], str]:
        loaded = self._ensure_loaded()
        threshold = conf_threshold if conf_threshold is not None else self.settings.default_conf_threshold
        results = loaded.model.predict(source=image, conf=threshold, verbose=False)
        image_area = float(image.width * image.height)
        detections: list[Detection] = []

        for result in results:
            boxes = getattr(result, "boxes", None)
            if boxes is None:
                continue
            for box in boxes:
                cls_idx = int(box.cls.item())
                raw_label = loaded.classes.get(cls_idx, str(cls_idx))
                category = map_label(raw_label)
                if category is None:
                    continue
                confidence = float(box.conf.item())
                x1, y1, x2, y2 = (float(v) for v in box.xyxy[0].tolist())
                width = max(0.0, x2 - x1)
                height = max(0.0, y2 - y1)
                area_ratio = (width * height) / image_area if image_area else 0.0
                severity, basis = severity_from_area(area_ratio)
                detections.append(
                    Detection(
                        category=category,  # type: ignore[arg-type]
                        raw_label=raw_label,
                        confidence=round(confidence, 4),
                        bbox=BoundingBox(x_min=x1, y_min=y1, x_max=x2, y_max=y2),
                        area_ratio=round(area_ratio, 5),
                        severity=severity,
                        severity_basis=basis,
                    )
                )

        detections.sort(key=lambda item: item.confidence, reverse=True)
        return detections, loaded.version


_detector: RoadDamageDetector | None = None


def get_detector(settings: Settings) -> RoadDamageDetector:
    global _detector
    if _detector is None:
        _detector = RoadDamageDetector(settings)
    return _detector
