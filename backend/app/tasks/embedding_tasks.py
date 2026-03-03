from app.celery_app import celery


@celery.task(name="embed_artifacts")
def embed_artifacts():
    """Embed all pending artifacts. Placeholder for Phase 2."""
    return {"status": "not_implemented"}
