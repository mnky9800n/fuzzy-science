from celery.result import AsyncResult
from fastapi import APIRouter

from app.celery_app import celery
from app.tasks.embedding_tasks import embed_artifacts
from app.tasks.clustering_tasks import cluster_artifacts

router = APIRouter()


@router.post("/embed")
async def trigger_embed():
    task = embed_artifacts.delay()
    return {"task_id": task.id, "status": "started"}


@router.post("/cluster")
async def trigger_cluster():
    task = cluster_artifacts.delay()
    return {"task_id": task.id, "status": "started"}


@router.get("/status/{task_id}")
async def get_task_status(task_id: str):
    result = AsyncResult(task_id, app=celery)
    response = {
        "task_id": task_id,
        "status": result.status,
    }
    if result.ready():
        response["result"] = result.result
    return response
