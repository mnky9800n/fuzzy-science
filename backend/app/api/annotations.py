from fastapi import APIRouter

router = APIRouter()


@router.post("/artifacts/{artifact_id}/annotations")
async def create_annotation(artifact_id: str):
    return {"artifact_id": artifact_id}


@router.get("/artifacts/{artifact_id}/annotations")
async def list_annotations(artifact_id: str):
    return []
