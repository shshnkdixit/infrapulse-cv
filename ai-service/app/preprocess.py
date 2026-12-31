from __future__ import annotations

import io
from typing import Any

import numpy as np
from PIL import ExifTags, Image, ImageFilter
from PIL.ExifTags import GPSTAGS, TAGS

from .schemas import ImageSignals

SCREENSHOT_MIME_HINTS = ("screenshot", "screen_shot", "screen-shot")
SOFTWARE_FLAGS = {
    "midjourney": "AI image generator tag",
    "dall-e": "AI image generator tag",
    "dall·e": "AI image generator tag",
    "stable diffusion": "AI image generator tag",
    "automatic1111": "AI image generator tag",
    "comfyui": "AI image generator tag",
    "firefly": "AI image generator tag",
    "photoshop": "Image editor tag",
    "gimp": "Image editor tag",
    "snapseed": "Image editor tag",
    "picsart": "Image editor tag",
    "canva": "Image editor tag",
    "screenshot": "Screenshot tool tag",
}


def open_image(data: bytes) -> Image.Image:
    """Decode image bytes, honour EXIF orientation and convert to RGB."""
    image = Image.open(io.BytesIO(data))
    image.load()
    exif = image.getexif()
    orientation = exif.get(0x0112) if exif else None
    if orientation in (2, 3, 4, 5, 6, 7, 8):
        # ImageOps.exif_transpose re-orients the pixels and strips the tag.
        from PIL import ImageOps

        image = ImageOps.exif_transpose(image)
    return image.convert("RGB")


def _read_exif(image: Image.Image, raw: bytes) -> dict[str, Any]:
    exif = image.getexif()
    result: dict[str, Any] = {
        "present": False,
        "make": None,
        "model": None,
        "software": None,
        "datetime": None,
        "gps_present": False,
    }
    if exif:
        named = {TAGS.get(tag, tag): value for tag, value in exif.items()}
        result["make"] = _clean(named.get("Make"))
        result["model"] = _clean(named.get("Model"))
        result["software"] = _clean(named.get("Software"))
        result["datetime"] = _clean(named.get("DateTimeOriginal") or named.get("DateTime"))
        gps_info = named.get("GPSInfo")
        if isinstance(gps_info, dict) and gps_info:
            result["gps_present"] = True
            result["gps_present"] = any(GPSTAGS.get(k, k) in ("GPSLatitude", "GPSLongitude") for k in gps_info)
        elif gps_info:
            result["gps_present"] = True
        result["present"] = any(result[key] for key in ("make", "model", "software", "datetime"))
    # A JPEG can carry EXIF even when PIL fails to parse the primary IFD.
    if not result["present"] and b"Exif\x00\x00" in raw[:131072]:
        result["present"] = True
    return result


def _clean(value: Any) -> str | None:
    if value is None:
        return None
    if isinstance(value, bytes):
        value = value.decode("utf-8", errors="ignore")
    text = str(value).replace("\x00", "").strip()
    return text[:120] or None


def _laplacian_variance(gray: np.ndarray) -> float:
    kernel = np.array([[0, 1, 0], [1, -4, 1], [0, 1, 0]], dtype=np.float32)
    padded = np.pad(gray.astype(np.float32), 1, mode="edge")
    height, width = gray.shape
    acc = np.zeros((height, width), dtype=np.float32)
    for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (0, 0)):
        weight = kernel[dy + 1][dx + 1]
        acc += weight * padded[1 + dy : 1 + dy + height, 1 + dx : 1 + dx + width]
    return float(acc.var())


def analyse_signals(image: Image.Image, raw: bytes, media_type: str, file_name: str = "") -> ImageSignals:
    """Extract metadata-consistency and quality signals used for suspicion scoring.

    These signals are advisory. Missing EXIF is normal for gallery uploads and
    web downscaling, so none of them trigger an automatic rejection on their own.
    """
    exif = _read_exif(image, raw)

    # Downscale a copy for the cheap pixel statistics.
    small = image.copy()
    small.thumbnail((512, 512))
    gray = np.asarray(small.convert("L"), dtype=np.uint8)
    edges = np.asarray(small.convert("L").filter(ImageFilter.FIND_EDGES), dtype=np.uint8)

    brightness = float(gray.mean() / 255.0)
    edge_density = float((edges > 40).mean())
    blur = _laplacian_variance(gray)

    software = (exif["software"] or "").lower()
    file_lower = file_name.lower()
    software_flags = [
        label for needle, label in SOFTWARE_FLAGS.items() if needle in software
    ]
    looks_like_screenshot = (
        any(hint in file_lower for hint in SCREENSHOT_MIME_HINTS)
        or bool(exif["software"] and "screenshot" in software)
        or (image.width % 2 == 0 and image.height % 2 == 0 and not exif["present"] and edge_density > 0.16)
    )

    return ImageSignals(
        width=image.width,
        height=image.height,
        bytes=len(raw),
        media_type=media_type,
        exif_present=bool(exif["present"]),
        exif_camera_make=exif["make"],
        exif_camera_model=exif["model"],
        exif_software=exif["software"],
        exif_datetime=exif["datetime"],
        gps_present=bool(exif["gps_present"]),
        blur_laplacian=round(blur, 2),
        mean_brightness=round(brightness, 3),
        edge_density=round(edge_density, 3),
        looks_like_screenshot=bool(looks_like_screenshot),
        software_flags=sorted(set(software_flags)),
    )
