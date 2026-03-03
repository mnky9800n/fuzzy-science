import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.tables import artifacts, cluster_memberships, clusters

router = APIRouter()


@router.get("")
async def list_clusters(db: Session = Depends(get_db)):
    stmt = select(clusters).order_by(clusters.c.time_start.asc())
    result = db.execute(stmt)
    rows = result.mappings().all()
    return [
        {
            **dict(r),
            "id": str(r["id"]),
            "cluster_run_id": str(r["cluster_run_id"]) if r["cluster_run_id"] else None,
            "centroid": None,  # Don't send 768d vector to frontend
        }
        for r in rows
    ]


@router.get("/timeline")
async def get_timeline(db: Session = Depends(get_db)):
    """Return cluster data shaped for the D3 timeline visualization."""
    stmt = select(clusters).order_by(clusters.c.time_start.asc())
    result = db.execute(stmt)
    rows = result.mappings().all()

    timeline_data = []
    for r in rows:
        # Count artifacts in this cluster
        count_stmt = (
            select(cluster_memberships.c.id)
            .where(cluster_memberships.c.cluster_id == r["id"])
        )
        count = len(db.execute(count_stmt).all())

        timeline_data.append({
            "id": str(r["id"]),
            "label": r["label"],
            "takeaway": r["takeaway"],
            "time_start": r["time_start"].isoformat() if r["time_start"] else None,
            "time_end": r["time_end"].isoformat() if r["time_end"] else None,
            "artifact_count": count,
        })

    return timeline_data


@router.get("/{cluster_id}")
async def get_cluster(cluster_id: str, db: Session = Depends(get_db)):
    try:
        cid = uuid.UUID(cluster_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid cluster ID")

    result = db.execute(select(clusters).where(clusters.c.id == cid))
    row = result.mappings().first()
    if not row:
        raise HTTPException(status_code=404, detail="Cluster not found")

    # Get artifacts in this cluster
    members_stmt = (
        select(
            artifacts.c.id,
            artifacts.c.filename,
            artifacts.c.artifact_type,
            artifacts.c.file_type,
            artifacts.c.file_size_bytes,
            artifacts.c.file_modified_at,
            cluster_memberships.c.similarity_score,
            cluster_memberships.c.rank,
        )
        .join(cluster_memberships, artifacts.c.id == cluster_memberships.c.artifact_id)
        .where(cluster_memberships.c.cluster_id == cid)
        .order_by(cluster_memberships.c.rank)
    )
    members = db.execute(members_stmt).mappings().all()

    return {
        "id": str(row["id"]),
        "label": row["label"],
        "takeaway": row["takeaway"],
        "time_start": row["time_start"].isoformat() if row["time_start"] else None,
        "time_end": row["time_end"].isoformat() if row["time_end"] else None,
        "created_at": row["created_at"].isoformat() if row["created_at"] else None,
        "artifacts": [
            {
                "id": str(m["id"]),
                "filename": m["filename"],
                "artifact_type": m["artifact_type"],
                "file_type": m["file_type"],
                "file_size_bytes": m["file_size_bytes"],
                "file_modified_at": m["file_modified_at"].isoformat() if m["file_modified_at"] else None,
                "similarity_score": m["similarity_score"],
                "rank": m["rank"],
            }
            for m in members
        ],
    }
