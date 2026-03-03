from datetime import datetime

from pydantic import BaseModel


class AnnotationCreate(BaseModel):
    tag: str | None = None
    comment: str | None = None


class AnnotationResponse(BaseModel):
    id: str
    artifact_id: str
    tag: str | None = None
    comment: str | None = None
    created_at: datetime

    model_config = {"from_attributes": True}
