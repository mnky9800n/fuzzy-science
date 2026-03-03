from pydantic import BaseModel


class ArtifactResponse(BaseModel):
    id: str
    filename: str
    artifact_type: str
