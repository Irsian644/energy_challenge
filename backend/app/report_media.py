"""Persist citizen report photos as PNG files on disk; serve via /api/reports/media/…"""
from __future__ import annotations

import base64
import re
from pathlib import Path

UPLOAD_ROOT = Path(__file__).resolve().parent.parent / "uploads" / "report_media"

DATA_URI_RE = re.compile(
    r"^data:image/(?P<fmt>png|jpeg|jpg|webp);base64,(?P<data>[A-Za-z0-9+/=\s]+)$",
    re.I,
)

# 1×1 PNG — used for demo seed evidence
DEMO_PNG_B64 = (
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
)


def persist_report_media(report_id: str, media: list[str]) -> list[str]:
    """Decode data-URIs (PNG preferred) and store under uploads/report_media/{report_id}/."""
    if not media:
        return []

    if not re.match(r"^REP-\d+$", report_id):
        return list(media)

    dest_dir = UPLOAD_ROOT / report_id
    dest_dir.mkdir(parents=True, exist_ok=True)

    urls: list[str] = []
    idx = 0
    for item in media:
        if not item or not isinstance(item, str):
            continue
        item = item.strip()
        if item.startswith("/api/reports/media/"):
            urls.append(item)
            continue
        if item.startswith("http://") or item.startswith("https://"):
            urls.append(item)
            continue

        m = DATA_URI_RE.match(item)
        if not m:
            continue

        idx += 1
        raw = base64.b64decode(m.group("data")[:600_000])
        name = f"evidence_{idx}.png"
        (dest_dir / name).write_bytes(raw)
        urls.append(f"/api/reports/media/{report_id}/{name}")

    return urls


def seed_demo_png(report_id: str, filename: str = "evidence_1.png") -> str:
    """Write a tiny PNG for seeded demo reports."""
    if not re.match(r"^REP-\d+$", report_id):
        return ""
    dest_dir = UPLOAD_ROOT / report_id
    dest_dir.mkdir(parents=True, exist_ok=True)
    path = dest_dir / filename
    path.write_bytes(base64.b64decode(DEMO_PNG_B64))
    return f"/api/reports/media/{report_id}/{filename}"


def media_file_path(report_id: str, filename: str) -> Path | None:
    if not re.match(r"^REP-\d+$", report_id):
        return None
    if not re.match(r"^evidence_\d+\.png$", filename):
        return None
    path = (UPLOAD_ROOT / report_id / filename).resolve()
    root = UPLOAD_ROOT.resolve()
    if not str(path).startswith(str(root)):
        return None
    return path if path.is_file() else None
