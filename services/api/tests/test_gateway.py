import base64
import hashlib
import hmac
import json
import os
from pathlib import Path
from time import time
from uuid import uuid4

from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
import pytest
from sqlalchemy import text

from app.db import make_engine
from app.main import create_app


ROOT = Path(__file__).resolve().parents[3]


def assertion(secret, user, sid, method, path, body=b"", query=""):
    def encode(obj):
        return base64.urlsafe_b64encode(json.dumps(obj).encode()).decode().rstrip("=")

    now = int(time())
    head = encode({"alg": "HS256", "typ": "JWT"})
    payload = encode({"iss": "campusnet-gateway", "aud": "campusnet-python", "sub": str(user), "sid": str(sid),
                      "jti": str(uuid4()), "iat": now, "exp": now + 15, "method": method, "pathname": path,
                      "query": query, "body": hashlib.sha256(body).hexdigest(), "ip": None})
    signature = hmac.digest(secret, f"{head}.{payload}".encode(), "sha256")
    return f"{head}.{payload}.{base64.urlsafe_b64encode(signature).decode().rstrip('=')}"


@pytest.mark.skipif(not os.getenv("TEST_POSTGRES_URL"), reason="requires a dedicated integration database")
def test_gateway_rechecks_actor_body_and_replay(monkeypatch):
    url = os.environ["TEST_POSTGRES_URL"]
    monkeypatch.setenv("DATABASE_URL", url)
    monkeypatch.delenv("DATABASE_MIGRATION_URL", raising=False)
    monkeypatch.delenv("AUTH_RUNTIME_DB_ROLE", raising=False)
    secret = bytes.fromhex("d4" * 32)
    monkeypatch.setenv("GATEWAY_SECRET", secret.hex())
    engine = make_engine(url)
    with engine.begin() as db:
        if not db.scalar(text("SELECT to_regclass('security.\"User\"')")):
            migration = ROOT / "apps/web/prisma/migrations/202612010001_security/migration.sql"
            db.exec_driver_sql(migration.read_text(encoding="utf-8"), execution_options={"no_parameters": True})
        user, sid = uuid4(), uuid4()
        db.execute(text('INSERT INTO security."User" (id,email,"passwordHash",role) VALUES (:id,:email,:pw,\'VIEWER\')'),
                   {"id": user, "email": f"{user}@test.invalid", "pw": "not used"})
        db.execute(text('INSERT INTO security."Session" (id,"userId","expiresAt") '
                        'VALUES (:sid,:user,now()+interval \'10 minutes\')'), {"sid": sid, "user": user})
    command.upgrade(Config(str(ROOT / "services/api/alembic.ini")), "head")
    with TestClient(create_app(url)) as client:
        endpoint = "/api/v1/incidents"
        assert client.get(endpoint).status_code == 401
        headers = {"X-CampusNet-Assertion": assertion(secret, user, sid, "GET", endpoint)}
        assert client.get(endpoint, headers=headers).status_code == 200
        assert client.get(endpoint, headers=headers).status_code == 401
        post = "/api/v1/reports"
        body = b'{"location_id":"library-1","category":"slow_network","description":"Synthetic browser incident"}'
        signed = assertion(secret, user, sid, "POST", post, body)
        headers = {"X-CampusNet-Assertion": signed, "Content-Type": "application/json"}
        assert client.post(post, headers=headers, content=body + b" ").status_code == 401
        assert client.post(post, headers=headers, content=body).status_code == 403
        with engine.begin() as db:
            db.execute(text('UPDATE security."Session" SET "revokedAt"=now() WHERE id=:sid'), {"sid": sid})
        fresh = {"X-CampusNet-Assertion": assertion(secret, user, sid, "GET", endpoint)}
        assert client.get(endpoint, headers=fresh).status_code == 401
    engine.dispose()
