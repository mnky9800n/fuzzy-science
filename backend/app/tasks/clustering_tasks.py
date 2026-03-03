from app.celery_app import celery


@celery.task(name="cluster_artifacts")
def cluster_artifacts():
    """Run PELT + HDBSCAN clustering. Placeholder for Phase 3."""
    return {"status": "not_implemented"}


@celery.task(name="hello_task")
def hello_task():
    """Simple test task to verify Celery connectivity."""
    return {"status": "ok", "message": "Hello from Celery worker!"}
