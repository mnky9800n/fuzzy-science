from fastapi import FastAPI
from pydantic import BaseModel
from sentence_transformers import SentenceTransformer

app = FastAPI(title="Nomic Embed Service")

model = SentenceTransformer("nomic-ai/nomic-embed-text-v1.5", trust_remote_code=True)


class EmbedRequest(BaseModel):
    texts: list[str]
    task_type: str = "search_document"


class EmbedResponse(BaseModel):
    embeddings: list[list[float]]
    model: str = "nomic-embed-text-v1.5"
    dimensions: int = 768


@app.get("/health")
async def health():
    return {"status": "ok", "model": "nomic-embed-text-v1.5"}


@app.post("/embed", response_model=EmbedResponse)
async def embed(request: EmbedRequest):
    prefixed = [f"{request.task_type}: {t}" for t in request.texts]
    vectors = model.encode(prefixed, normalize_embeddings=True)
    return EmbedResponse(
        embeddings=vectors.tolist(),
        dimensions=vectors.shape[1],
    )
