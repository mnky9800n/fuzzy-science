import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from fastapi.responses import FileResponse
from sqlalchemy import select, delete
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.tables import artifacts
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


@router.get("", response_model=list[ArtifactResponse])
async def list_artifacts(db: Session = Depends(get_db)):
    result = db.execute(select(artifacts).order_by(artifacts.c.ingested_at.desc()))
    rows = result.mappings().all()
    return [ArtifactResponse(**{**dict(r), "id": str(r["id"])}) for r in rows]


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
