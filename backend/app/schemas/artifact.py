from datetime import datetime
from typing import Literal

from pydantic import BaseModel


class ArtifactResponse(BaseModel):
    id: str
    filename: str
    original_path: str | None = None
    file_type: str
    artifact_type: str
    storage_path: str
    file_size_bytes: int | None = None
    file_created_at: datetime | None = None
    file_modified_at: datetime | None = None
    ingested_at: datetime
    extracted_text: str | None = None
    ingest_source: str = "local_file"
    embedding_status: Literal["embedded", "outdated", "pending"] = "pending"

    model_config = {"from_attributes": True}


class ArtifactUploadResponse(BaseModel):
    id: str
    filename: str
    artifact_type: str
    file_size_bytes: int | None = None
    ingested_at: datetime
