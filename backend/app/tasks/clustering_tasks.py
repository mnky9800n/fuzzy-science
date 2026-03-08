import json
import uuid
from datetime import datetime, timezone

import redis

from app.celery_app import celery
from app.database import SessionLocal
from app.models.tables import cluster_runs
from app.services.clustering import run_clustering_pipeline
from app.services.summarization import summarize_all_clusters
from app.services.theme_extraction import extract_themes, detect_novel_themes
from sqlalchemy import insert, update


@celery.task(name="cluster_artifacts", bind=True)
def cluster_artifacts(self):
    """Run full clustering pipeline: PELT + HDBSCAN + Claude summarization."""
    r = redis.Redis.from_url(celery.conf.broker_url)
    db = SessionLocal()

    try:
        # Create a cluster run record
        run_id = uuid.uuid4()
        db.execute(
            insert(cluster_runs).values(
                id=run_id,
                started_at=datetime.now(timezone.utc),
                status="running",
                parameters_json={
                    "pelt_penalty": 10,
                    "hdbscan_min_cluster_size": 2,
                    "hdbscan_min_samples": 1,
                },
            )
        )
        db.commit()

        def clustering_progress(**kwargs):
            r.publish(
                "processing_events",
                json.dumps({
                    **kwargs,
                    "task_id": self.request.id,
                    "run_id": str(run_id),
                }),
            )

        # Step 1: Cluster
        result = run_clustering_pipeline(db, run_id, progress_callback=clustering_progress)

        # Step 2: Summarize clusters
        summary_count = summarize_all_clusters(db, run_id, progress_callback=clustering_progress)

        # Step 3: Extract research themes from cluster summaries
        theme_count = extract_themes(db, run_id, progress_callback=clustering_progress)

        # Step 4: Detect novel themes (compare to previous runs)
        novel_count = detect_novel_themes(db, run_id)
        if novel_count > 0:
            clustering_progress(
                type="novel_themes_detected",
                message=f"Detected {novel_count} novel research direction(s)",
            )

        # Mark run as complete
        db.execute(
            update(cluster_runs)
            .where(cluster_runs.c.id == run_id)
            .values(
                completed_at=datetime.now(timezone.utc),
                status="completed",
            )
        )
        db.commit()

        r.publish(
            "processing_events",
            json.dumps({
                "type": "clustering_complete",
                "message": f"Clustering complete: {result['clusters']} clusters, {summary_count} summarized, {theme_count} themes",
                "task_id": self.request.id,
                "run_id": str(run_id),
            }),
        )

        return {
            "run_id": str(run_id),
            "segments": result["segments"],
            "clusters": result["clusters"],
            "summarized": summary_count,
            "themes": theme_count,
            "novel_themes": novel_count,
        }

    except Exception as e:
        # Mark run as failed
        if 'run_id' in locals():
            db.execute(
                update(cluster_runs)
                .where(cluster_runs.c.id == run_id)
                .values(
                    completed_at=datetime.now(timezone.utc),
                    status="failed",
                )
            )
            db.commit()
        raise
    finally:
        db.close()


@celery.task(name="hello_task")
def hello_task():
    """Simple test task to verify Celery connectivity."""
    return {"status": "ok", "message": "Hello from Celery worker!"}
