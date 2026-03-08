"""Theme extraction — synthesize emergent research themes from cluster takeaways."""

import json
import uuid
from datetime import datetime, timezone

import anthropic
import numpy as np
from sqlalchemy import insert, select
from sqlalchemy.orm import Session

from app.config import settings
from app.models.tables import (
    artifacts,
    artifact_embeddings,
    cluster_memberships,
    clusters,
    research_themes,
    theme_artifact_links,
    theme_cluster_links,
)
from app.services.embedding import call_embed_service


def _get_cluster_summaries(db: Session, run_id) -> list[dict]:
    """Fetch all clusters with their takeaways and artifact info for a run."""
    stmt = select(clusters).where(clusters.c.cluster_run_id == run_id).order_by(clusters.c.time_start.asc())
    rows = db.execute(stmt).mappings().all()

    result = []
    for row in rows:
        # Get artifact filenames and types for this cluster
        members_stmt = (
            select(
                artifacts.c.id,
                artifacts.c.filename,
                artifacts.c.artifact_type,
                artifacts.c.file_modified_at,
                cluster_memberships.c.similarity_score,
            )
            .join(cluster_memberships, artifacts.c.id == cluster_memberships.c.artifact_id)
            .where(cluster_memberships.c.cluster_id == row["id"])
            .order_by(cluster_memberships.c.rank)
        )
        members = [dict(m) for m in db.execute(members_stmt).mappings().all()]

        result.append({
            "cluster_id": row["id"],
            "label": row["label"],
            "takeaway": row["takeaway"],
            "time_start": row["time_start"],
            "time_end": row["time_end"],
            "artifacts": members,
        })
    return result


def _extract_themes_via_llm(cluster_summaries: list[dict]) -> list[dict]:
    """Second-pass LLM call: synthesize research themes from cluster takeaways."""
    # Build the context
    cluster_context = []
    for i, cs in enumerate(cluster_summaries, 1):
        time_range = ""
        if cs["time_start"] and cs["time_end"]:
            time_range = f" [{cs['time_start'].strftime('%Y-%m-%d')} to {cs['time_end'].strftime('%Y-%m-%d')}]"
        artifact_list = ", ".join(
            f"{a['filename']} ({a['artifact_type']})" for a in cs["artifacts"][:5]
        )
        cluster_context.append(
            f"Cluster {i}{time_range}:\n"
            f"  Research direction: {cs['takeaway']}\n"
            f"  Key artifacts: {artifact_list}\n"
            f"  Total artifacts: {len(cs['artifacts'])}"
        )

    context = "\n\n".join(cluster_context)

    client = anthropic.Anthropic(api_key=settings.anthropic_api_key)
    response = client.messages.create(
        model="claude-sonnet-4-20250514",
        max_tokens=1500,
        messages=[
            {
                "role": "user",
                "content": f"""You are analyzing a research project by looking at clusters of artifacts produced over time. Each cluster has a research direction inferred from its contents.

{context}

Your task: identify the emergent research themes — the high-level scientific insights or key findings that this body of work is building toward. These are not summaries of file contents; they are the conclusions or discoveries that the research artifacts collectively support.

Think of these as the "key points" that would appear at the top of a published paper — but derived purely from the evidence in the artifacts.

For each theme:
- Write a concise title (one line, like a key point)
- Write a 2-3 sentence description explaining what the evidence shows
- List which cluster numbers contribute to this theme

Return your answer as a JSON array:
[
  {{
    "title": "...",
    "description": "...",
    "contributing_clusters": [1, 2, ...]
  }},
  ...
]

Return ONLY the JSON array, no other text.""",
            }
        ],
    )

    raw = response.content[0].text.strip()
    # Handle markdown code blocks
    if raw.startswith("```"):
        raw = raw.split("\n", 1)[1]
        if raw.endswith("```"):
            raw = raw[:-3].strip()

    return json.loads(raw)


def _compute_theme_centroid(db: Session, artifact_ids: list) -> list[float] | None:
    """Compute centroid embedding for a set of artifacts."""
    if not artifact_ids:
        return None

    stmt = (
        select(artifact_embeddings.c.embedding)
        .where(artifact_embeddings.c.artifact_id.in_(artifact_ids))
    )
    rows = db.execute(stmt).all()
    if not rows:
        return None

    embeddings = np.array([row[0] for row in rows])
    centroid = np.mean(embeddings, axis=0)
    norm = np.linalg.norm(centroid)
    if norm > 0:
        centroid = centroid / norm
    return centroid.tolist()


def extract_themes(db: Session, run_id, progress_callback=None) -> int:
    """Extract research themes from cluster summaries. Returns count of themes."""
    cluster_summaries = _get_cluster_summaries(db, run_id)

    if not cluster_summaries:
        return 0

    if progress_callback:
        progress_callback(
            type="theme_extraction_start",
            message=f"Extracting themes from {len(cluster_summaries)} clusters",
        )

    # LLM synthesizes themes
    themes_data = _extract_themes_via_llm(cluster_summaries)

    now = datetime.now(timezone.utc)
    theme_count = 0

    for theme in themes_data:
        # Map cluster indices back to actual cluster data
        contributing_indices = theme.get("contributing_clusters", [])
        contributing_clusters = []
        for idx in contributing_indices:
            if 1 <= idx <= len(cluster_summaries):
                contributing_clusters.append(cluster_summaries[idx - 1])

        # Collect all artifact IDs from contributing clusters
        all_artifact_ids = []
        all_timestamps = []
        for cs in contributing_clusters:
            for a in cs["artifacts"]:
                all_artifact_ids.append(a["id"])
                if a["file_modified_at"]:
                    all_timestamps.append(a["file_modified_at"])

        # Compute theme centroid from contributing artifacts
        centroid = _compute_theme_centroid(db, all_artifact_ids)

        # Time bounds
        time_first = min(all_timestamps) if all_timestamps else None
        time_latest = max(all_timestamps) if all_timestamps else None

        theme_id = uuid.uuid4()
        db.execute(
            insert(research_themes).values(
                id=theme_id,
                cluster_run_id=run_id,
                title=theme["title"],
                description=theme["description"],
                centroid=centroid,
                time_first_seen=time_first,
                time_latest=time_latest,
                is_novel=0,
                created_at=now,
            )
        )

        # Link theme to clusters
        for cs in contributing_clusters:
            db.execute(
                insert(theme_cluster_links).values(
                    id=uuid.uuid4(),
                    theme_id=theme_id,
                    cluster_id=cs["cluster_id"],
                )
            )

        # Link theme to artifacts with relevance scores
        if centroid is not None and all_artifact_ids:
            centroid_np = np.array(centroid)
            stmt = (
                select(artifact_embeddings.c.artifact_id, artifact_embeddings.c.embedding)
                .where(artifact_embeddings.c.artifact_id.in_(all_artifact_ids))
            )
            emb_rows = db.execute(stmt).all()

            scored = []
            for aid, emb in emb_rows:
                emb_np = np.array(emb)
                emb_norm = np.linalg.norm(emb_np)
                if emb_norm > 0:
                    score = float(np.dot(emb_np / emb_norm, centroid_np))
                else:
                    score = 0.0
                scored.append((aid, score))

            scored.sort(key=lambda x: x[1], reverse=True)

            for rank, (aid, score) in enumerate(scored, 1):
                db.execute(
                    insert(theme_artifact_links).values(
                        id=uuid.uuid4(),
                        theme_id=theme_id,
                        artifact_id=aid,
                        relevance_score=score,
                        rank=rank,
                    )
                )

        theme_count += 1
        if progress_callback:
            progress_callback(
                type="theme_extracted",
                message=f"Extracted theme: {theme['title']}",
            )

    db.commit()

    return theme_count


def detect_novel_themes(db: Session, run_id, threshold: float = 0.75) -> int:
    """Compare current themes against previous run's themes. Mark novel ones."""
    # Get previous run's themes
    from sqlalchemy import and_

    current_themes = db.execute(
        select(research_themes)
        .where(research_themes.c.cluster_run_id == run_id)
    ).mappings().all()

    if not current_themes:
        return 0

    # Find the most recent prior run
    from app.models.tables import cluster_runs
    prior_run = db.execute(
        select(cluster_runs.c.id)
        .where(
            and_(
                cluster_runs.c.id != run_id,
                cluster_runs.c.status == "completed",
            )
        )
        .order_by(cluster_runs.c.completed_at.desc())
        .limit(1)
    ).scalar()

    if not prior_run:
        # First run — all themes are novel
        for t in current_themes:
            db.execute(
                research_themes.update()
                .where(research_themes.c.id == t["id"])
                .values(is_novel=1)
            )
        db.commit()
        return len(current_themes)

    prior_themes = db.execute(
        select(research_themes)
        .where(research_themes.c.cluster_run_id == prior_run)
    ).mappings().all()

    if not prior_themes:
        for t in current_themes:
            db.execute(
                research_themes.update()
                .where(research_themes.c.id == t["id"])
                .values(is_novel=1)
            )
        db.commit()
        return len(current_themes)

    # Compare centroids
    prior_centroids = []
    for pt in prior_themes:
        if pt["centroid"] is not None:
            prior_centroids.append(np.array(pt["centroid"]))

    novel_count = 0
    for ct in current_themes:
        if ct["centroid"] is None or not prior_centroids:
            db.execute(
                research_themes.update()
                .where(research_themes.c.id == ct["id"])
                .values(is_novel=1)
            )
            novel_count += 1
            continue

        ct_vec = np.array(ct["centroid"])
        ct_norm = np.linalg.norm(ct_vec)
        if ct_norm > 0:
            ct_vec = ct_vec / ct_norm

        max_sim = max(
            float(np.dot(ct_vec, pv / np.linalg.norm(pv))) if np.linalg.norm(pv) > 0 else 0.0
            for pv in prior_centroids
        )

        if max_sim < threshold:
            db.execute(
                research_themes.update()
                .where(research_themes.c.id == ct["id"])
                .values(is_novel=1)
            )
            novel_count += 1

    db.commit()
    return novel_count
