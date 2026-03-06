"""Clustering service — PELT temporal segmentation + HDBSCAN."""

import uuid
from datetime import datetime, timezone

import hdbscan
import numpy as np
import ruptures as rpt
from sqlalchemy import insert, select, update
from sqlalchemy.orm import Session

from app.models.tables import (
    artifact_embeddings,
    artifacts,
    cluster_memberships,
    cluster_runs,
    clusters,
    research_themes,
    theme_artifact_links,
    theme_cluster_links,
)


def fetch_embedded_artifacts(db: Session) -> list[dict]:
    """Fetch all artifacts that have embeddings, ordered by file_modified_at."""
    stmt = (
        select(
            artifacts.c.id,
            artifacts.c.filename,
            artifacts.c.file_modified_at,
            artifacts.c.extracted_text,
            artifact_embeddings.c.embedding,
        )
        .join(artifact_embeddings, artifacts.c.id == artifact_embeddings.c.artifact_id)
        .order_by(artifacts.c.file_modified_at.asc())
    )
    result = db.execute(stmt)
    return [dict(r) for r in result.mappings().all()]


def temporal_segmentation(timestamps: list[datetime], min_size: int = 2) -> list[tuple[int, int]]:
    """Run PELT change-point detection on timestamp sequence.

    Returns list of (start_idx, end_idx) segment boundaries.
    """
    if len(timestamps) <= min_size:
        return [(0, len(timestamps))]

    # Convert to seconds since first timestamp
    base = timestamps[0].timestamp()
    signal = np.array([(t.timestamp() - base) for t in timestamps]).reshape(-1, 1)

    # PELT with RBF kernel
    try:
        algo = rpt.Pelt(model="rbf", min_size=min_size).fit(signal)
        breakpoints = algo.predict(pen=10)
    except Exception:
        # Fallback: single segment
        return [(0, len(timestamps))]

    # Convert breakpoints to segments
    segments = []
    prev = 0
    for bp in breakpoints:
        segments.append((prev, bp))
        prev = bp

    return segments


def spatial_clustering(
    embeddings: np.ndarray,
    min_cluster_size: int = 2,
    min_samples: int = 1,
) -> np.ndarray:
    """Run HDBSCAN on embedding vectors. Returns cluster labels (-1 = noise)."""
    if len(embeddings) < min_cluster_size:
        return np.zeros(len(embeddings), dtype=int)

    clusterer = hdbscan.HDBSCAN(
        min_cluster_size=min_cluster_size,
        min_samples=min_samples,
        metric="euclidean",
    )
    labels = clusterer.fit_predict(embeddings)
    return labels


def compute_centroid(embeddings: np.ndarray) -> list[float]:
    """Compute the mean embedding vector."""
    centroid = np.mean(embeddings, axis=0)
    # Normalize
    norm = np.linalg.norm(centroid)
    if norm > 0:
        centroid = centroid / norm
    return centroid.tolist()


def compute_similarity_scores(embeddings: np.ndarray, centroid: np.ndarray) -> list[float]:
    """Compute cosine similarity of each embedding to the centroid."""
    centroid_norm = centroid / np.linalg.norm(centroid) if np.linalg.norm(centroid) > 0 else centroid
    scores = []
    for emb in embeddings:
        emb_norm = emb / np.linalg.norm(emb) if np.linalg.norm(emb) > 0 else emb
        score = float(np.dot(emb_norm, centroid_norm))
        scores.append(score)
    return scores


def run_clustering_pipeline(
    db: Session,
    run_id: uuid.UUID,
    progress_callback=None,
) -> dict:
    """Full clustering pipeline: fetch → segment → cluster → store."""
    # Clean up previous runs
    from sqlalchemy import delete
    db.execute(delete(theme_artifact_links))
    db.execute(delete(theme_cluster_links))
    db.execute(delete(research_themes))
    db.execute(delete(cluster_memberships))
    db.execute(delete(clusters))
    db.execute(delete(cluster_runs).where(cluster_runs.c.id != run_id))
    db.commit()

    data = fetch_embedded_artifacts(db)

    if not data:
        return {"segments": 0, "clusters": 0}

    # Extract arrays
    timestamps = [row["file_modified_at"] or datetime.now(timezone.utc) for row in data]
    embeddings = np.array([row["embedding"] for row in data])
    artifact_ids = [row["id"] for row in data]

    # Step 1: Temporal segmentation
    segments = temporal_segmentation(timestamps)
    if progress_callback:
        progress_callback(
            type="segments_found",
            message=f"Found {len(segments)} temporal segments",
        )

    # Step 2: HDBSCAN within each segment
    cluster_count = 0
    now = datetime.now(timezone.utc)

    for seg_idx, (start, end) in enumerate(segments):
        seg_embeddings = embeddings[start:end]
        seg_artifact_ids = artifact_ids[start:end]
        seg_timestamps = timestamps[start:end]

        # Scale min_cluster_size with segment size to avoid too many tiny clusters
        seg_min_size = max(3, len(seg_embeddings) // 10)
        labels = spatial_clustering(seg_embeddings, min_cluster_size=seg_min_size)
        unique_labels = set(labels)
        unique_labels.discard(-1)  # Remove noise label

        if not unique_labels:
            # If all noise, treat whole segment as one cluster
            unique_labels = {0}
            labels = np.zeros(len(labels), dtype=int)

        for label in sorted(unique_labels):
            mask = labels == label
            cluster_embeddings = seg_embeddings[mask]
            cluster_artifact_ids = [aid for aid, m in zip(seg_artifact_ids, mask) if m]
            cluster_timestamps = [t for t, m in zip(seg_timestamps, mask) if m]

            centroid = compute_centroid(cluster_embeddings)
            scores = compute_similarity_scores(cluster_embeddings, np.array(centroid))

            # Sort by similarity (descending) and assign ranks
            ranked = sorted(
                zip(cluster_artifact_ids, scores),
                key=lambda x: x[1],
                reverse=True,
            )

            cluster_id = uuid.uuid4()
            db.execute(
                insert(clusters).values(
                    id=cluster_id,
                    time_start=min(cluster_timestamps),
                    time_end=max(cluster_timestamps),
                    label=f"Cluster {cluster_count + 1}",
                    centroid=centroid,
                    cluster_run_id=run_id,
                    created_at=now,
                )
            )

            for rank, (aid, score) in enumerate(ranked, 1):
                db.execute(
                    insert(cluster_memberships).values(
                        id=uuid.uuid4(),
                        cluster_id=cluster_id,
                        artifact_id=aid,
                        similarity_score=score,
                        rank=rank,
                    )
                )

            cluster_count += 1

            if progress_callback:
                progress_callback(
                    type="cluster_formed",
                    message=f"Formed cluster {cluster_count}",
                )

    db.commit()

    # Update run with counts
    db.execute(
        update(cluster_runs)
        .where(cluster_runs.c.id == run_id)
        .values(
            cluster_count=cluster_count,
            artifact_count=len(data),
        )
    )
    db.commit()

    return {"segments": len(segments), "clusters": cluster_count}
