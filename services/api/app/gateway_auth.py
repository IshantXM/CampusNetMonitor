import base64
from datetime import datetime, timezone
from hashlib import sha256
import hmac
from ipaddress import ip_address
import json
import re
from time import time
from uuid import UUID, uuid4

from fastapi import HTTPException
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError

from .db import GatewayAssertion


RULES = (
    ("GET", r"/api/v1/dashboard/summary", "analytics:read"),
    ("GET", r"/api/v1/models/active(?:/evaluation)?", "analytics:read"),
    ("GET", r"/api/v1/(?:incidents(?:/[\w-]+)?|reports/[\w-]+)", "alerts:read"),
    ("POST", r"/api/v1/(?:reports|diagnoses|incidents/[\w-]+/(?:status|notes))", "alerts:resolve"),
    ("PATCH", r"/api/v1/incidents/[\w-]+/status", "alerts:resolve"),
)
PERMISSIONS = {
    "SUPER_ADMIN": {"analytics:read", "alerts:read", "alerts:resolve"},
    "NETWORK_ENGINEER": {"analytics:read", "alerts:read", "alerts:resolve"},
    "VIEWER": {"analytics:read", "alerts:read"},
}


def decode(segment):
    return base64.b64decode(segment + "=" * (-len(segment) % 4), altchars=b"-_", validate=True)


def authenticate(request, db, key, body=b""):
    path = request.url.path
    method = request.method
    if method == "GET" and path in {"/health", "/ready"}:
        return
    required = next((permission for verb, pattern, permission in RULES if verb == method and re.fullmatch(pattern, path)), None)
    if not required:
        raise HTTPException(403, "Operation is not permitted")
    assertion = request.headers.get("X-CampusNet-Assertion", "")
    try:
        if len(assertion) > 1600:
            raise ValueError
        header, payload, signature = assertion.split(".")
        expected = hmac.digest(key, f"{header}.{payload}".encode(), "sha256")
        if not hmac.compare_digest(decode(signature), expected):
            raise ValueError
        if json.loads(decode(header)) != {"alg": "HS256", "typ": "JWT"}:
            raise ValueError
        claims = json.loads(decode(payload))
        now = time()
        if (claims["iss"] != "campusnet-gateway" or claims["aud"] != "campusnet-python"
                or claims["method"] != method or claims["pathname"] != path or claims["exp"] <= now
                or claims["query"] != request.url.query or claims["body"] != sha256(body).hexdigest()
                or claims["iat"] > now + 2 or not 0 < claims["exp"] - claims["iat"] <= 15):
            raise ValueError
        user_id, session_id, jti = UUID(claims["sub"]), UUID(claims["sid"]), UUID(claims["jti"])
        source_ip = str(ip_address(claims["ip"])) if claims.get("ip") else None
    except (ValueError, KeyError, TypeError, AttributeError):
        raise HTTPException(401, "Sign in to continue") from None
    db.add(GatewayAssertion(id=str(jti), expires_at=datetime.fromtimestamp(claims["exp"], timezone.utc)))
    try:
        if jti.int >> 120 == 0:
            db.execute(text("DELETE FROM gateway_assertions WHERE expires_at < now() - interval '1 minute'"))
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(401, "Sign in to continue") from None
    sql = '''SELECT u.role FROM security."User" u JOIN security."Session" s ON s."userId" = u.id
             WHERE u.id = :user AND s.id = :session AND u."isActive" AND s."revokedAt" IS NULL
             AND s."expiresAt" > CURRENT_TIMESTAMP'''
    if method != "GET":
        sql += " FOR SHARE OF u, s"
    role = db.execute(text(sql), {"user": user_id, "session": session_id}).scalar_one_or_none()
    if role is None:
        raise HTTPException(401, "Sign in to continue")
    if required not in PERMISSIONS.get(role, set()):
        raise HTTPException(403, "You are not permitted to perform this action")
    db.info["actor"] = {"user": user_id, "role": role, "ip": source_ip}


def audit_change(db, action, target):
    actor = db.info.get("actor")
    if actor is None:  # Isolated factory tests deliberately have no PostgreSQL security schema.
        return
    db.execute(text('''INSERT INTO security."AuditLog" (id,"userId",role,action,"targetResourceId","ipAddress")
                      VALUES (:id,:user,CAST(:role AS security."Role"),:action,:target,:ip)'''),
               {**actor, "id": uuid4(), "action": action, "target": target})
