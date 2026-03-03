from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    database_url: str = "postgresql://postgres:devpassword@db:5432/semanticscience"
    redis_url: str = "redis://redis:6379/0"
    embed_service_url: str = "http://nomic-embed:8001"
    anthropic_api_key: str = ""
    storage_path: str = "/app/storage"

    model_config = {"env_file": ".env"}


settings = Settings()
