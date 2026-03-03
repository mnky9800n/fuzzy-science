from celery import Celery

from app.config import settings

celery = Celery(
    "semanticscience",
    broker=settings.redis_url,
    backend=settings.redis_url,
    include=[
        "app.tasks.embedding_tasks",
        "app.tasks.clustering_tasks",
    ],
)

celery.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
    task_track_started=True,
    result_expires=3600,
)
