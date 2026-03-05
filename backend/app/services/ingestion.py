"""File ingestion service — saves files, extracts metadata, inserts to DB."""

import shutil
import uuid
from datetime import datetime, timezone
from pathlib import Path

from sqlalchemy import insert
from sqlalchemy.orm import Session

from app.config import settings
from app.models.tables import artifacts
from app.services.file_parsing import parse_file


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
    # Priority for file_modified_at: content_date > provided value > now
    effective_date = parsed.content_date or file_modified_at or now
    row = {
        "id": artifact_id,
        "filename": safe_name,
        "original_path": original_path or filename,
        "file_type": parsed.file_type,
        "artifact_type": parsed.artifact_type,
        "storage_path": str(storage_path),
        "file_size_bytes": parsed.file_size_bytes,
        "file_created_at": file_created_at,
        "file_modified_at": effective_date,
        "ingested_at": now,
        "extracted_text": parsed.extracted_text,
        "ingest_source": "local_file",
    }

    db.execute(insert(artifacts).values(**row))
    db.commit()

    return {**row, "id": str(artifact_id)}


def _should_skip_file(filepath: Path) -> bool:
    """Only skip files that are too large or empty."""
    try:
        size = filepath.stat().st_size
        if size > 50 * 1024 * 1024:  # >50MB
            return True
        if size == 0:
            return True
    except OSError:
        return True
    return False


def ingest_local_path(
    db: Session,
    local_path: str,
    progress_callback=None,
) -> dict:
    """Walk a local directory and ingest all files.

    The path is relative to the user's home directory which is mounted
    at LOCAL_MOUNT_PATH inside the container. No hardcoded skip lists —
    the file parser decides what's text vs binary.
    """
    mount = Path(settings.local_mount_path)
    if local_path.startswith("~"):
        source_dir = mount / local_path[2:].lstrip("/")
    elif local_path.startswith("/"):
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

    # Collect all files
    all_files = []
    for item in sorted(source_dir.rglob("*")):
        if not item.is_file():
            continue
        if _should_skip_file(item):
            continue
        all_files.append(item)

    total = len(all_files)
    ingested = 0
    skipped = 0

    for i, filepath in enumerate(all_files):
        try:
            # Copy file to storage
            artifact_id = uuid.uuid4()
            storage_dir = Path(settings.storage_path) / str(artifact_id)
            storage_dir.mkdir(parents=True, exist_ok=True)
            storage_path = storage_dir / filepath.name
            shutil.copy2(str(filepath), str(storage_path))

            # Let the parser decide if it's supported
            parsed = parse_file(str(storage_path), filepath.name)
            stat = filepath.stat()

            now = datetime.now(timezone.utc)
            fs_mtime = datetime.fromtimestamp(stat.st_mtime, tz=timezone.utc)
            # Priority: content_date (email Date header, PDF metadata) > filesystem mtime
            effective_date = parsed.content_date or fs_mtime
            row = {
                "id": artifact_id,
                "filename": filepath.name,
                "original_path": str(filepath.relative_to(source_dir)),
                "file_type": parsed.file_type,
                "artifact_type": parsed.artifact_type,
                "storage_path": str(storage_path),
                "file_size_bytes": parsed.file_size_bytes,
                "file_created_at": datetime.fromtimestamp(stat.st_birthtime, tz=timezone.utc) if hasattr(stat, "st_birthtime") else None,
                "file_modified_at": effective_date,
                "ingested_at": now,
                "extracted_text": parsed.extracted_text,
                "ingest_source": "local_path",
            }

            db.execute(insert(artifacts).values(**row))
            db.commit()
            ingested += 1

        except (ValueError, OSError):
            # ValueError from parse_file means binary/unsupported — clean up and skip
            cleanup = Path(settings.storage_path) / str(artifact_id)
            if cleanup.exists():
                shutil.rmtree(cleanup, ignore_errors=True)
            skipped += 1
            continue
        except Exception:
            skipped += 1
            continue

        if progress_callback and (ingested % 10 == 0 or i == total - 1):
            progress_callback(ingested=ingested, total=total, skipped=skipped)

    return {"total_found": total, "ingested": ingested, "skipped": skipped}
