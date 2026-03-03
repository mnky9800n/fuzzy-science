from fastapi import APIRouter

router = APIRouter()


@router.get("")
async def list_clusters():
    return []


@router.get("/timeline")
async def get_timeline():
    return []


@router.get("/{cluster_id}")
async def get_cluster(cluster_id: str):
    return {"id": cluster_id}
