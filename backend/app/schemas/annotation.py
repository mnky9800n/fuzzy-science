from pydantic import BaseModel


class AnnotationCreate(BaseModel):
    tag: str | None = None
    comment: str | None = None
