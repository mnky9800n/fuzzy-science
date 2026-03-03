import json

import redis

from app.celery_app import celery
from app.database import SessionLocal
from app.services.embedding import embed_all_pending


@celery.task(name="embed_artifacts", bind=True)
def embed_artifacts(self):
    """Embed all pending artifacts. Publishes progress to Redis for WebSocket relay."""
    r = redis.Redis.from_url(celery.conf.broker_url)
    db = SessionLocal()

    try:
        def progress_callback(embedded, total):
            r.publish(
                "processing_events",
                json.dumps({
                    "type": "embedding_progress",
                    "message": f"Embedded {embedded}/{total} artifacts",
                    "progress": embedded,
                    "total": total,
                    "task_id": self.request.id,
                }),
            )

        result = embed_all_pending(db, progress_callback=progress_callback)

        r.publish(
            "processing_events",
            json.dumps({
                "type": "embedding_complete",
                "message": f"Embedding complete: {result['embedded']} artifacts",
                "task_id": self.request.id,
            }),
        )

        return result
    finally:
        db.close()
