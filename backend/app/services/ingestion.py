"""File ingestion service — saves files, extracts metadata, inserts to DB."""

import shutil
import uuid
from datetime import datetime, timezone
from pathlib import Path

from sqlalchemy import insert
from sqlalchemy.orm import Session

from app.config import settings
from app.models.tables import artifacts
from app.services.file_parsing import parse_file, detect_artifact_type

# Binary files we should skip entirely
SKIP_EXTENSIONS = {".pyc", ".pyo", ".so", ".dylib", ".o", ".a", ".exe", ".dll",
                   ".whl", ".egg", ".tar", ".gz", ".zip", ".rar", ".7z",
                   ".pack", ".idx"}
SKIP_DIRS = {"node_modules", "__pycache__", ".venv", "venv", ".tox", "dist", "build",
             ".eggs", "*.egg-info"}


def save_uploaded_file(
    db: Session,
    file_bytes: bytes,
    filename: str,
    original_path: str | None = None,
    file_created_at: datetime | None = None,
    file_modified_at: datetime | None = None,
) -> dict:
    artifact_id = uuid.uuid4()
    safe_name = Path(filename).name
    storage_dir = Path(settings.storage_path) / str(artifact_id)
    storage_dir.mkdir(parents=True, exist_ok=True)
    storage_path = storage_dir / safe_name
    storage_path.write_bytes(file_bytes)

    parsed = parse_file(str(storage_path), safe_name)

    now = datetime.now(timezone.utc)
    row = {
        "id": artifact_id,
        "filename": safe_name,
        "original_path": original_path or filename,
        "file_type": parsed.file_type,
        "artifact_type": parsed.artifact_type,
        "storage_path": str(storage_path),
        "file_size_bytes": parsed.file_size_bytes,
        "file_created_at": file_created_at,
        "file_modified_at": file_modified_at or now,
        "ingested_at": now,
        "extracted_text": parsed.extracted_text,
        "ingest_source": "local_file",
    }

    db.execute(insert(artifacts).values(**row))
    db.commit()

    return {**row, "id": str(artifact_id)}


def _should_skip_dir(dirname: str) -> bool:
    if dirname in SKIP_DIRS:
        return True
    for pattern in SKIP_DIRS:
        if pattern.startswith("*") and dirname.endswith(pattern[1:]):
            return True
    return False


def _should_skip_file(filepath: Path) -> bool:
    if filepath.suffix.lower() in SKIP_EXTENSIONS:
        return True
    # Skip very large files (>50MB)
    try:
        if filepath.stat().st_size > 50 * 1024 * 1024:
            return True
        # Skip empty files
        if filepath.stat().st_size == 0:
            return True
    except OSError:
        return True
    return False


def _is_binary(filepath: Path) -> bool:
    """Quick check if a file is binary by reading first 8KB."""
    try:
        with open(filepath, "rb") as f:
            chunk = f.read(8192)
        # If it has null bytes, it's binary
        return b"\x00" in chunk
    except OSError:
        return True


def ingest_local_path(
    db: Session,
    local_path: str,
    progress_callback=None,
) -> dict:
    """Walk a local directory and ingest all supported files.

    The path is relative to the user's home directory which is mounted
    at LOCAL_MOUNT_PATH inside the container.
    """
    # Resolve the path: user provides path relative to their home, or absolute
    mount = Path(settings.local_mount_path)
    if local_path.startswith("~"):
        # ~/repos/foo -> /host/repos/foo
        source_dir = mount / local_path[2:]
    elif local_path.startswith("/"):
        # /Users/someone/repos/foo -> try to map it
        # The home dir is mounted at /host, so strip the home prefix
        home_prefix = str(Path.home())
        if local_path.startswith(home_prefix):
            source_dir = mount / local_path[len(home_prefix) + 1:]
        else:
            source_dir = Path(local_path)
    else:
        source_dir = mount / local_path

    if not source_dir.exists():
        raise ValueError(f"Path not found: {local_path} (resolved to {source_dir})")
    if not source_dir.is_dir():
        raise ValueError(f"Path is not a directory: {local_path}")

    # Collect all files first
    all_files = []
    for item in sorted(source_dir.rglob("*")):
        if not item.is_file():
            continue
        # Check if any parent dir should be skipped
        rel = item.relative_to(source_dir)
        if any(_should_skip_dir(part) for part in rel.parts[:-1]):
            continue
        if _should_skip_file(item):
            continue
        all_files.append(item)

    total = len(all_files)
    ingested = 0
    skipped = 0

    for i, filepath in enumerate(all_files):
        try:
            # Check if it's binary (skip non-image, non-pdf binary files)
            ext = filepath.suffix.lower()
            if ext not in {".pdf"} and ext not in {".png", ".jpg", ".jpeg", ".gif", ".webp", ".bmp", ".tiff"}:
                if _is_binary(filepath):
                    skipped += 1
                    continue

            # Determine artifact type
            try:
                detect_artifact_type(filepath.name)
            except ValueError:
                skipped += 1
                continue

            # Copy file to storage
            artifact_id = uuid.uuid4()
            storage_dir = Path(settings.storage_path) / str(artifact_id)
            storage_dir.mkdir(parents=True, exist_ok=True)
            storage_path = storage_dir / filepath.name
            shutil.copy2(str(filepath), str(storage_path))

            parsed = parse_file(str(storage_path), filepath.name)
            stat = filepath.stat()

            now = datetime.now(timezone.utc)
            row = {
                "id": artifact_id,
                "filename": filepath.name,
                "original_path": str(filepath.relative_to(source_dir)),
                "file_type": parsed.file_type,
                "artifact_type": parsed.artifact_type,
                "storage_path": str(storage_path),
                "file_size_bytes": parsed.file_size_bytes,
                "file_created_at": datetime.fromtimestamp(stat.st_birthtime, tz=timezone.utc) if hasattr(stat, "st_birthtime") else None,
                "file_modified_at": datetime.fromtimestamp(stat.st_mtime, tz=timezone.utc),
                "ingested_at": now,
                "extracted_text": parsed.extracted_text,
                "ingest_source": "local_path",
            }

            db.execute(insert(artifacts).values(**row))
            db.commit()
            ingested += 1

        except Exception as e:
            skipped += 1
            continue

        if progress_callback and (ingested % 10 == 0 or i == total - 1):
            progress_callback(ingested=ingested, total=total, skipped=skipped)

    return {"total_found": total, "ingested": ingested, "skipped": skipped}
