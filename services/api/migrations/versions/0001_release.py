"""Create the release schema without discarding legacy scaffold incidents or events."""

from alembic import op
import sqlalchemy as sa


revision = "0001_release"
down_revision = None


def string(name, size, **kwargs):
    return sa.Column(name, sa.String(size), nullable=False, **kwargs)


def fk(name, table, key="id", size=40):
    return sa.Column(name, sa.String(size), sa.ForeignKey(f"{table}.{key}"), nullable=False)


def stamp():
    return sa.Column("created_at", sa.DateTime(timezone=True), nullable=False)


def upgrade():
    tables = set(sa.inspect(op.get_bind()).get_table_names())
    if "incidents" not in tables:
        op.create_table("incidents", string("id", 40, primary_key=True), string("title", 140),
                        string("building", 80), string("floor", 40), string("category", 40),
                        string("severity", 20), string("status", 20), sa.Column("reports", sa.Integer, nullable=False), stamp())
    op.create_index("ix_incidents_status_time", "incidents", ["status", "created_at"])
    if "incident_events" not in tables:
        op.create_table("incident_events", string("id", 40, primary_key=True), fk("incident_id", "incidents"),
                        string("kind", 32), sa.Column("note", sa.Text, nullable=False), stamp())
        op.create_index("ix_incident_events_incident_id", "incident_events", ["incident_id"])
    op.create_table("demo_locations", string("id", 40, primary_key=True), string("building", 80), string("floor", 40))
    op.create_table("incident_groups", string("key", 120, primary_key=True), fk("incident_id", "incidents"))
    op.create_table("reports", string("id", 40, primary_key=True), fk("incident_id", "incidents"),
                    fk("location_id", "demo_locations"), string("category", 40), string("description", 500), stamp())
    op.create_index("ix_reports_incident_id", "reports", ["incident_id"])
    op.create_index("ix_reports_location_time", "reports", ["location_id", "created_at"])
    op.create_table("model_versions", string("sha256", 64, primary_key=True), string("version", 30, unique=True),
                    sa.Column("metadata_json", sa.JSON, nullable=False))
    op.create_table("model_predictions", string("id", 40, primary_key=True), fk("incident_id", "incidents"),
                    fk("model_sha256", "model_versions", "sha256", 64), string("sample_id", 40),
                    sa.Column("result", sa.JSON, nullable=False), stamp())
    op.create_index("ix_model_predictions_incident_id", "model_predictions", ["incident_id"])


def downgrade():
    raise RuntimeError("This initial release preserves legacy records; roll back with a database backup")
