"""Summarization service — Claude API for cluster takeaways."""

import anthropic
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.config import settings
from app.models.tables import artifacts, cluster_memberships, clusters


def get_cluster_artifacts_text(db: Session, cluster_id) -> list[dict]:
    """Get top-5 artifacts for a cluster, ranked by similarity."""
    stmt = (
        select(
            artifacts.c.filename,
            artifacts.c.extracted_text,
            artifacts.c.artifact_type,
            cluster_memberships.c.rank,
            cluster_memberships.c.similarity_score,
        )
        .join(cluster_memberships, artifacts.c.id == cluster_memberships.c.artifact_id)
        .where(cluster_memberships.c.cluster_id == cluster_id)
        .order_by(cluster_memberships.c.rank)
        .limit(5)
    )
    result = db.execute(stmt)
    return [dict(r) for r in result.mappings().all()]


def summarize_cluster(db: Session, cluster_id, cluster_label: str) -> str:
    """Generate a 2-3 sentence takeaway for a cluster using Claude."""
    artifact_texts = get_cluster_artifacts_text(db, cluster_id)

    if not artifact_texts:
        return "No artifacts in this cluster."

    # Build context from top artifacts
    context_parts = []
    for art in artifact_texts:
        text = art["extracted_text"] or f"[{art['artifact_type']} file: {art['filename']}]"
        # Truncate long texts
        if len(text) > 2000:
            text = text[:2000] + "..."
        context_parts.append(f"- {art['filename']} (rank {art['rank']}, similarity {art['similarity_score']:.3f}):\n{text}")

    context = "\n\n".join(context_parts)

    client = anthropic.Anthropic(api_key=settings.anthropic_api_key)
    response = client.messages.create(
        model="claude-sonnet-4-20250514",
        max_tokens=300,
        messages=[
            {
                "role": "user",
                "content": f"""You are analyzing a cluster of research artifacts that have been grouped together based on semantic similarity and temporal proximity.

Cluster label: {cluster_label}

Top artifacts in this cluster:
{context}

Write a 2-3 sentence takeaway summarizing what this cluster represents — the key theme, topic, or research activity these artifacts share. Be specific and informative.""",
            }
        ],
    )

    return response.content[0].text


def summarize_all_clusters(db: Session, run_id, progress_callback=None) -> int:
    """Summarize all clusters in a run. Returns count summarized."""
    stmt = select(clusters).where(clusters.c.cluster_run_id == run_id)
    result = db.execute(stmt)
    cluster_rows = result.mappings().all()

    count = 0
    for row in cluster_rows:
        takeaway = summarize_cluster(db, row["id"], row["label"] or "Unnamed")

        db.execute(
            update(clusters)
            .where(clusters.c.id == row["id"])
            .values(takeaway=takeaway)
        )
        db.commit()

        count += 1
        if progress_callback:
            progress_callback(
                type="summarization_progress",
                message=f"Summarized cluster {count}/{len(cluster_rows)}",
                progress=count,
                total=len(cluster_rows),
            )

    return count
