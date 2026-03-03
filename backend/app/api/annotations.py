import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import insert, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.tables import annotations, artifacts
from app.schemas.annotation import AnnotationCreate, AnnotationResponse

router = APIRouter()


@router.post("/artifacts/{artifact_id}/annotations", response_model=AnnotationResponse)
async def create_annotation(
    artifact_id: str,
    body: AnnotationCreate,
    db: Session = Depends(get_db),
):
    try:
        aid = uuid.UUID(artifact_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid artifact ID")

    # Verify artifact exists
    result = db.execute(select(artifacts.c.id).where(artifacts.c.id == aid))
    if not result.first():
        raise HTTPException(status_code=404, detail="Artifact not found")

    if not body.tag and not body.comment:
        raise HTTPException(status_code=400, detail="At least one of tag or comment is required")

    annotation_id = uuid.uuid4()
    now = datetime.now(timezone.utc)

    db.execute(
        insert(annotations).values(
            id=annotation_id,
            artifact_id=aid,
            tag=body.tag,
            comment=body.comment,
            created_at=now,
        )
    )
    db.commit()

    return AnnotationResponse(
        id=str(annotation_id),
        artifact_id=artifact_id,
        tag=body.tag,
        comment=body.comment,
        created_at=now,
    )


@router.get("/artifacts/{artifact_id}/annotations", response_model=list[AnnotationResponse])
async def list_annotations(artifact_id: str, db: Session = Depends(get_db)):
    try:
        aid = uuid.UUID(artifact_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid artifact ID")

    result = db.execute(
        select(annotations)
        .where(annotations.c.artifact_id == aid)
        .order_by(annotations.c.created_at.desc())
    )
    rows = result.mappings().all()
    return [
        AnnotationResponse(
            **{**dict(r), "id": str(r["id"]), "artifact_id": str(r["artifact_id"])}
        )
        for r in rows
    ]
