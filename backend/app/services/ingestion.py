"""File ingestion service — saves files, extracts metadata, inserts to DB."""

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
    # Use only the basename for storage — filename may contain folder paths
    # from webkitdirectory uploads (e.g. "subfolder/report.pdf")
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
