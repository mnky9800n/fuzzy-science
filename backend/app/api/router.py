from fastapi import APIRouter

from app.api.artifacts import router as artifacts_router
from app.api.clusters import router as clusters_router
from app.api.annotations import router as annotations_router
from app.api.processing import router as processing_router
from app.api.themes import router as themes_router

api_router = APIRouter()
api_router.include_router(artifacts_router, prefix="/artifacts", tags=["artifacts"])
api_router.include_router(clusters_router, prefix="/clusters", tags=["clusters"])
api_router.include_router(themes_router, prefix="/themes", tags=["themes"])
api_router.include_router(annotations_router, tags=["annotations"])
api_router.include_router(processing_router, prefix="/processing", tags=["processing"])
