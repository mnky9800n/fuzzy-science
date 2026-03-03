from fastapi import APIRouter

router = APIRouter()


@router.post("/embed")
async def trigger_embed():
    return {"status": "not_implemented"}


@router.post("/cluster")
async def trigger_cluster():
    return {"status": "not_implemented"}


@router.get("/status/{run_id}")
async def get_status(run_id: str):
    return {"run_id": run_id, "status": "not_implemented"}
