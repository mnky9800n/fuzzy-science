from fastapi import APIRouter

router = APIRouter()


@router.get("")
async def list_artifacts():
    return []


@router.get("/{artifact_id}")
async def get_artifact(artifact_id: str):
    return {"id": artifact_id}
