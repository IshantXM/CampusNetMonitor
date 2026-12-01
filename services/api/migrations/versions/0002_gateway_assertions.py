"""Consume signed web-to-API assertions exactly once."""

from alembic import op
import sqlalchemy as sa


revision = "0002_gateway_assertions"
down_revision = "0001_release"


def upgrade():
    op.create_table("gateway_assertions",
                    sa.Column("id", sa.String(36), primary_key=True),
                    sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
                    sa.Column("created_at", sa.DateTime(timezone=True), nullable=False))
    op.create_index("ix_gateway_assertions_expires_at", "gateway_assertions", ["expires_at"])


def downgrade():
    op.drop_index("ix_gateway_assertions_expires_at", table_name="gateway_assertions")
    op.drop_table("gateway_assertions")
