"""Add research_themes, theme_artifact_links, theme_cluster_links

Revision ID: 002
Revises: 001
Create Date: 2026-03-05
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID
from pgvector.sqlalchemy import Vector

revision = "002"
down_revision = "001"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "research_themes",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("cluster_run_id", UUID(as_uuid=True), sa.ForeignKey("cluster_runs.id", ondelete="CASCADE")),
        sa.Column("title", sa.Text(), nullable=False),
        sa.Column("description", sa.Text()),
        sa.Column("centroid", Vector(768)),
        sa.Column("time_first_seen", sa.DateTime(timezone=True)),
        sa.Column("time_latest", sa.DateTime(timezone=True)),
        sa.Column("is_novel", sa.Integer(), server_default=sa.text("0")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
    )

    op.create_table(
        "theme_artifact_links",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("theme_id", UUID(as_uuid=True), sa.ForeignKey("research_themes.id", ondelete="CASCADE"), nullable=False),
        sa.Column("artifact_id", UUID(as_uuid=True), sa.ForeignKey("artifacts.id", ondelete="CASCADE"), nullable=False),
        sa.Column("relevance_score", sa.Float()),
        sa.Column("rank", sa.Integer()),
    )

    op.create_table(
        "theme_cluster_links",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("theme_id", UUID(as_uuid=True), sa.ForeignKey("research_themes.id", ondelete="CASCADE"), nullable=False),
        sa.Column("cluster_id", UUID(as_uuid=True), sa.ForeignKey("clusters.id", ondelete="CASCADE"), nullable=False),
    )


def downgrade():
    op.drop_table("theme_cluster_links")
    op.drop_table("theme_artifact_links")
    op.drop_table("research_themes")
