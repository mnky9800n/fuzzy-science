import uuid
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from fastapi.responses import FileResponse
from sqlalchemy import func, select, delete, update
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.tables import artifact_embeddings, artifacts
from app.schemas.artifact import ArtifactResponse, ArtifactUploadResponse
from app.services.ingestion import save_uploaded_file, ingest_local_path

router = APIRouter()


@router.post("/upload", response_model=ArtifactUploadResponse)
async def upload_artifact(
    file: UploadFile = File(...),
    original_path: str | None = Form(None),
    file_created_at: str | None = Form(None),
    file_modified_at: str | None = Form(None),
    db: Session = Depends(get_db),
):
    if not file.filename:
        raise HTTPException(status_code=400, detail="No filename provided")

    file_bytes = await file.read()

    created = None
    if file_created_at:
        created = datetime.fromisoformat(file_created_at)
    modified = None
    if file_modified_at:
        modified = datetime.fromisoformat(file_modified_at)

    try:
        result = save_uploaded_file(
            db=db,
            file_bytes=file_bytes,
            filename=file.filename,
            original_path=original_path,
            file_created_at=created,
            file_modified_at=modified,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    return ArtifactUploadResponse(
        id=result["id"],
        filename=result["filename"],
        artifact_type=result["artifact_type"],
        file_size_bytes=result["file_size_bytes"],
        ingested_at=result["ingested_at"],
    )


from pydantic import BaseModel


class IngestPathRequest(BaseModel):
    path: str


@router.post("/ingest-path")
async def ingest_path(body: IngestPathRequest, db: Session = Depends(get_db)):
    try:
        result = ingest_local_path(db=db, local_path=body.path)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    return result


def _compute_embedding_status(ingested_at: datetime, embedding_created_at: datetime | None) -> str:
    if embedding_created_at is None:
        return "pending"
    if embedding_created_at < ingested_at:
        return "outdated"
    return "embedded"


@router.get("", response_model=list[ArtifactResponse])
async def list_artifacts(db: Session = Depends(get_db)):
    # Subquery: most recent embedding timestamp per artifact.
    latest_embedding = (
        select(
            artifact_embeddings.c.artifact_id,
            func.max(artifact_embeddings.c.created_at).label("latest_created_at"),
        )
        .group_by(artifact_embeddings.c.artifact_id)
        .subquery()
    )

    query = (
        select(artifacts, latest_embedding.c.latest_created_at)
        .outerjoin(latest_embedding, artifacts.c.id == latest_embedding.c.artifact_id)
        .order_by(artifacts.c.ingested_at.desc())
    )
    rows = db.execute(query).mappings().all()

    return [
        ArtifactResponse(
            **{**dict(r), "id": str(r["id"])},
            embedding_status=_compute_embedding_status(r["ingested_at"], r["latest_created_at"]),
        )
        for r in rows
    ]


@router.get("/{artifact_id}", response_model=ArtifactResponse)
async def get_artifact(artifact_id: str, db: Session = Depends(get_db)):
    try:
        aid = uuid.UUID(artifact_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid artifact ID")

    result = db.execute(select(artifacts).where(artifacts.c.id == aid))
    row = result.mappings().first()
    if not row:
        raise HTTPException(status_code=404, detail="Artifact not found")
    return ArtifactResponse(**{**dict(row), "id": str(row["id"])})


@router.get("/{artifact_id}/file")
async def serve_artifact_file(artifact_id: str, db: Session = Depends(get_db)):
    try:
        aid = uuid.UUID(artifact_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid artifact ID")

    result = db.execute(
        select(artifacts.c.storage_path, artifacts.c.file_type, artifacts.c.filename)
        .where(artifacts.c.id == aid)
    )
    row = result.mappings().first()
    if not row:
        raise HTTPException(status_code=404, detail="Artifact not found")
    return FileResponse(row["storage_path"], media_type=row["file_type"], filename=row["filename"])


@router.delete("/{artifact_id}")
async def delete_artifact(artifact_id: str, db: Session = Depends(get_db)):
    try:
        aid = uuid.UUID(artifact_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid artifact ID")

    result = db.execute(delete(artifacts).where(artifacts.c.id == aid))
    db.commit()
    if result.rowcount == 0:
        raise HTTPException(status_code=404, detail="Artifact not found")
    return {"status": "deleted"}


@router.post("/fix-dates")
async def fix_dates(db: Session = Depends(get_db)):
    """Backfill file_modified_at by extracting dates from content (email headers, PDF metadata)."""
    from app.services.file_parsing import extract_eml_date, extract_pdf_date

    result = db.execute(select(artifacts))
    rows = result.mappings().all()
    fixed = 0
    for row in rows:
        storage_path = Path(row["storage_path"])
        if not storage_path.exists():
            continue

        content_date = None
        artifact_type = row["artifact_type"]

        if artifact_type == "email":
            try:
                content_date = extract_eml_date(str(storage_path))
            except Exception:
                pass
        elif artifact_type == "pdf":
            try:
                content_date = extract_pdf_date(str(storage_path))
            except Exception:
                pass

        if content_date:
            db.execute(
                update(artifacts)
                .where(artifacts.c.id == row["id"])
                .values(file_modified_at=content_date)
            )
            fixed += 1
    db.commit()
    return {"fixed": fixed, "total": len(rows)}
