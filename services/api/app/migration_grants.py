"""Grant the API runtime only the SQL privileges required by its routes."""

import os
import re

from sqlalchemy.engine import Connection


def grant_api_runtime(connection: Connection) -> None:
    configured_role = os.getenv("AUTH_RUNTIME_DB_ROLE")
    if connection.dialect.name != "postgresql" or not configured_role:
        return
    if not re.fullmatch(r"[a-z_][a-z_0-9]{0,62}", configured_role):
        raise ValueError("Invalid runtime PostgreSQL role name")
    role = connection.dialect.identifier_preparer.quote(configured_role)
    connection.exec_driver_sql(f"GRANT USAGE ON SCHEMA public TO {role}")
    connection.exec_driver_sql(f"GRANT USAGE ON SCHEMA security TO {role}")
    connection.exec_driver_sql(f'GRANT SELECT ON security."User", security."Session" TO {role}')
    connection.exec_driver_sql(f'GRANT INSERT ON security."AuditLog" TO {role}')
    connection.exec_driver_sql(
        f"GRANT SELECT, INSERT, UPDATE ON TABLE "
        "public.incidents, public.incident_events, public.incident_groups, public.reports, "
        "public.demo_locations, public.model_versions, public.model_predictions "
        f"TO {role}"
    )
    connection.exec_driver_sql(f"GRANT SELECT, INSERT, DELETE ON public.gateway_assertions TO {role}")
