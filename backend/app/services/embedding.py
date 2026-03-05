"""Embedding service — calls nomic-embed and stores vectors."""

import uuid
from datetime import datetime, timezone

import httpx
from sqlalchemy import insert, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.config import settings
from app.models.tables import artifacts, artifact_embeddings

MODEL_NAME = "nomic-embed-text-v1.5"
BATCH_SIZE = 1
MAX_TEXT_CHARS = 8000  # ~2k tokens, conservative for memory-constrained environments


def get_pending_artifacts(db: Session) -> list[dict]:
    """Get artifacts that don't have embeddings yet."""
    subq = select(artifact_embeddings.c.artifact_id)
    stmt = (
        select(artifacts)
        .where(artifacts.c.id.notin_(subq))
        .where(artifacts.c.extracted_text.isnot(None))
        .order_by(artifacts.c.ingested_at)
    )
    result = db.execute(stmt)
    return [dict(r) for r in result.mappings().all()]


def call_embed_service(texts: list[str]) -> list[list[float]]:
    """Call the nomic-embed service to get embeddings."""
    response = httpx.post(
        f"{settings.embed_service_url}/embed",
        json={"texts": texts, "task_type": "search_document"},
        timeout=120.0,
    )
    response.raise_for_status()
    return response.json()["embeddings"]


def embed_artifact_batch(db: Session, artifact_rows: list[dict]) -> int:
    """Embed a batch of artifacts and store in DB. Returns count embedded."""
    texts = [(row["extracted_text"] or "")[:MAX_TEXT_CHARS] for row in artifact_rows]
    embeddings = call_embed_service(texts)

    now = datetime.now(timezone.utc)
    count = 0
    for row, embedding in zip(artifact_rows, embeddings):
        try:
            db.execute(
                insert(artifact_embeddings).values(
                    id=uuid.uuid4(),
                    artifact_id=row["id"],
                    embedding=embedding,
                    model_name=MODEL_NAME,
                    created_at=now,
                )
            )
            db.commit()
            count += 1
        except IntegrityError:
            db.rollback()
    return count


def embed_all_pending(db: Session, progress_callback=None) -> dict:
    """Embed all artifacts that don't have embeddings yet."""
    pending = get_pending_artifacts(db)
    total = len(pending)

    if total == 0:
        return {"total": 0, "embedded": 0}

    embedded = 0
    for i in range(0, total, BATCH_SIZE):
        batch = pending[i : i + BATCH_SIZE]
        count = embed_artifact_batch(db, batch)
        embedded += count
        if progress_callback:
            progress_callback(embedded=embedded, total=total)

    return {"total": total, "embedded": embedded}
