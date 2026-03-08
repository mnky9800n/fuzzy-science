import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.tables import (
    artifacts,
    clusters,
    research_themes,
    theme_artifact_links,
    theme_cluster_links,
)

router = APIRouter()


@router.get("")
async def list_themes(db: Session = Depends(get_db)):
    stmt = select(research_themes).order_by(research_themes.c.time_first_seen.asc())
    rows = db.execute(stmt).mappings().all()

    result = []
    for r in rows:
        # Count linked artifacts
        artifact_count = len(
            db.execute(
                select(theme_artifact_links.c.id)
                .where(theme_artifact_links.c.theme_id == r["id"])
            ).all()
        )

        # Get linked cluster IDs
        cluster_ids = [
            str(row[0])
            for row in db.execute(
                select(theme_cluster_links.c.cluster_id)
                .where(theme_cluster_links.c.theme_id == r["id"])
            ).all()
        ]

        result.append({
            "id": str(r["id"]),
            "title": r["title"],
            "description": r["description"],
            "time_first_seen": r["time_first_seen"].isoformat() if r["time_first_seen"] else None,
            "time_latest": r["time_latest"].isoformat() if r["time_latest"] else None,
            "is_novel": bool(r["is_novel"]),
            "artifact_count": artifact_count,
            "cluster_ids": cluster_ids,
            "created_at": r["created_at"].isoformat() if r["created_at"] else None,
        })

    return result


@router.get("/{theme_id}")
async def get_theme(theme_id: str, db: Session = Depends(get_db)):
    try:
        tid = uuid.UUID(theme_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid theme ID")

    row = db.execute(
        select(research_themes).where(research_themes.c.id == tid)
    ).mappings().first()

    if not row:
        raise HTTPException(status_code=404, detail="Theme not found")

    # Get linked artifacts with relevance scores
    artifact_stmt = (
        select(
            artifacts.c.id,
            artifacts.c.filename,
            artifacts.c.artifact_type,
            artifacts.c.file_type,
            artifacts.c.file_size_bytes,
            artifacts.c.file_modified_at,
            theme_artifact_links.c.relevance_score,
            theme_artifact_links.c.rank,
        )
        .join(theme_artifact_links, artifacts.c.id == theme_artifact_links.c.artifact_id)
        .where(theme_artifact_links.c.theme_id == tid)
        .order_by(theme_artifact_links.c.rank)
    )
    artifact_rows = db.execute(artifact_stmt).mappings().all()

    # Get linked clusters
    cluster_stmt = (
        select(
            clusters.c.id,
            clusters.c.label,
            clusters.c.takeaway,
            clusters.c.time_start,
            clusters.c.time_end,
        )
        .join(theme_cluster_links, clusters.c.id == theme_cluster_links.c.cluster_id)
        .where(theme_cluster_links.c.theme_id == tid)
        .order_by(clusters.c.time_start)
    )
    cluster_rows = db.execute(cluster_stmt).mappings().all()

    return {
        "id": str(row["id"]),
        "title": row["title"],
        "description": row["description"],
        "time_first_seen": row["time_first_seen"].isoformat() if row["time_first_seen"] else None,
        "time_latest": row["time_latest"].isoformat() if row["time_latest"] else None,
        "is_novel": bool(row["is_novel"]),
        "artifacts": [
            {
                "id": str(a["id"]),
                "filename": a["filename"],
                "artifact_type": a["artifact_type"],
                "file_type": a["file_type"],
                "file_size_bytes": a["file_size_bytes"],
                "file_modified_at": a["file_modified_at"].isoformat() if a["file_modified_at"] else None,
                "relevance_score": a["relevance_score"],
                "rank": a["rank"],
            }
            for a in artifact_rows
        ],
        "clusters": [
            {
                "id": str(c["id"]),
                "label": c["label"],
                "takeaway": c["takeaway"],
                "time_start": c["time_start"].isoformat() if c["time_start"] else None,
                "time_end": c["time_end"].isoformat() if c["time_end"] else None,
            }
            for c in cluster_rows
        ],
    }
