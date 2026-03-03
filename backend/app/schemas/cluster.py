from pydantic import BaseModel


class ClusterResponse(BaseModel):
    id: str
    label: str | None = None
    takeaway: str | None = None
