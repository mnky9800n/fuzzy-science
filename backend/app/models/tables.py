import uuid

from pgvector.sqlalchemy import Vector
from sqlalchemy import (
    BigInteger,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    MetaData,
    Table,
    Text,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID

metadata = MetaData()

artifacts = Table(
    "artifacts",
    metadata,
    Column("id", UUID(as_uuid=True), primary_key=True, default=uuid.uuid4),
    Column("filename", Text, nullable=False),
    Column("original_path", Text),
    Column("file_type", Text, nullable=False),
    Column("artifact_type", Text, nullable=False),
    Column("storage_path", Text, nullable=False),
    Column("file_size_bytes", BigInteger),
    Column("file_created_at", DateTime(timezone=True)),
    Column("file_modified_at", DateTime(timezone=True)),
    Column("ingested_at", DateTime(timezone=True), nullable=False, server_default=text("now()")),
    Column("extracted_text", Text),
    Column("ingest_source", Text, nullable=False, server_default=text("'local_file'")),
    Column("metadata_json", JSONB),
)

artifact_embeddings = Table(
    "artifact_embeddings",
    metadata,
    Column("id", UUID(as_uuid=True), primary_key=True, default=uuid.uuid4),
    Column("artifact_id", UUID(as_uuid=True), ForeignKey("artifacts.id", ondelete="CASCADE"), nullable=False),
    Column("embedding", Vector(768)),
    Column("model_name", Text, nullable=False),
    Column("created_at", DateTime(timezone=True), nullable=False, server_default=text("now()")),
)

cluster_runs = Table(
    "cluster_runs",
    metadata,
    Column("id", UUID(as_uuid=True), primary_key=True, default=uuid.uuid4),
    Column("started_at", DateTime(timezone=True), nullable=False, server_default=text("now()")),
    Column("completed_at", DateTime(timezone=True)),
    Column("status", Text, nullable=False),
    Column("artifact_count", Integer),
    Column("cluster_count", Integer),
    Column("parameters_json", JSONB),
)

clusters = Table(
    "clusters",
    metadata,
    Column("id", UUID(as_uuid=True), primary_key=True, default=uuid.uuid4),
    Column("time_start", DateTime(timezone=True)),
    Column("time_end", DateTime(timezone=True)),
    Column("label", Text),
    Column("takeaway", Text),
    Column("centroid", Vector(768)),
    Column("cluster_run_id", UUID(as_uuid=True), ForeignKey("cluster_runs.id", ondelete="CASCADE")),
    Column("created_at", DateTime(timezone=True), nullable=False, server_default=text("now()")),
)

cluster_memberships = Table(
    "cluster_memberships",
    metadata,
    Column("id", UUID(as_uuid=True), primary_key=True, default=uuid.uuid4),
    Column("cluster_id", UUID(as_uuid=True), ForeignKey("clusters.id", ondelete="CASCADE"), nullable=False),
    Column("artifact_id", UUID(as_uuid=True), ForeignKey("artifacts.id", ondelete="CASCADE"), nullable=False),
    Column("similarity_score", Float),
    Column("rank", Integer),
)

annotations = Table(
    "annotations",
    metadata,
    Column("id", UUID(as_uuid=True), primary_key=True, default=uuid.uuid4),
    Column("artifact_id", UUID(as_uuid=True), ForeignKey("artifacts.id", ondelete="CASCADE"), nullable=False),
    Column("tag", Text),
    Column("comment", Text),
    Column("created_at", DateTime(timezone=True), nullable=False, server_default=text("now()")),
)

research_themes = Table(
    "research_themes",
    metadata,
    Column("id", UUID(as_uuid=True), primary_key=True, default=uuid.uuid4),
    Column("cluster_run_id", UUID(as_uuid=True), ForeignKey("cluster_runs.id", ondelete="CASCADE")),
    Column("title", Text, nullable=False),
    Column("description", Text),
    Column("centroid", Vector(768)),
    Column("time_first_seen", DateTime(timezone=True)),
    Column("time_latest", DateTime(timezone=True)),
    Column("is_novel", Integer, server_default=text("0")),
    Column("created_at", DateTime(timezone=True), nullable=False, server_default=text("now()")),
)

theme_artifact_links = Table(
    "theme_artifact_links",
    metadata,
    Column("id", UUID(as_uuid=True), primary_key=True, default=uuid.uuid4),
    Column("theme_id", UUID(as_uuid=True), ForeignKey("research_themes.id", ondelete="CASCADE"), nullable=False),
    Column("artifact_id", UUID(as_uuid=True), ForeignKey("artifacts.id", ondelete="CASCADE"), nullable=False),
    Column("relevance_score", Float),
    Column("rank", Integer),
)

theme_cluster_links = Table(
    "theme_cluster_links",
    metadata,
    Column("id", UUID(as_uuid=True), primary_key=True, default=uuid.uuid4),
    Column("theme_id", UUID(as_uuid=True), ForeignKey("research_themes.id", ondelete="CASCADE"), nullable=False),
    Column("cluster_id", UUID(as_uuid=True), ForeignKey("clusters.id", ondelete="CASCADE"), nullable=False),
)
