from alembic import context

from app.db import Base, db_url, make_engine


def migrate(connection):
    context.configure(connection=connection, target_metadata=Base.metadata)
    with context.begin_transaction():
        context.run_migrations()


connection = context.config.attributes.get("connection")
if context.is_offline_mode():
    raise RuntimeError("The migration inspects the database; use online mode")
if connection is not None:
    migrate(connection)
else:
    with make_engine(db_url()).connect() as connection:
        migrate(connection)
