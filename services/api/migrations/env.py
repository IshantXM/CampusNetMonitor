from alembic import context
import os

from app.db import Base, db_url, make_engine
from app.migration_grants import grant_api_runtime


def migrate(connection):
    context.configure(connection=connection, target_metadata=Base.metadata)
    with context.begin_transaction():
        context.run_migrations()
        grant_api_runtime(connection)


connection = context.config.attributes.get("connection")
if context.is_offline_mode():
    raise RuntimeError("The migration inspects the database; use online mode")
if connection is not None:
    migrate(connection)
else:
    with make_engine(os.getenv("DATABASE_MIGRATION_URL", db_url())).connect() as connection:
        migrate(connection)
