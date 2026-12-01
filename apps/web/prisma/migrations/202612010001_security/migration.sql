CREATE SCHEMA IF NOT EXISTS security;
CREATE TYPE security."Role" AS ENUM ('SUPER_ADMIN','NETWORK_ENGINEER','VIEWER');
CREATE TYPE security."DeviceStatus" AS ENUM ('ONLINE','OFFLINE','MAINTENANCE');

CREATE TABLE security."User" (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    email varchar(254) NOT NULL UNIQUE CHECK (email = lower(email)),
    "passwordHash" text NOT NULL,
    role security."Role" NOT NULL DEFAULT 'VIEWER',
    "isActive" boolean NOT NULL DEFAULT true,
    "failedLoginAttempts" integer NOT NULL DEFAULT 0 CHECK ("failedLoginAttempts" >= 0),
    "lockedUntil" timestamptz(3),
    "createdAt" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "User_role_isActive_idx" ON security."User" (role,"isActive");

CREATE TABLE security."Session" (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "userId" uuid NOT NULL REFERENCES security."User"(id) ON DELETE RESTRICT ON UPDATE CASCADE,
    "createdAt" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" timestamptz(3) NOT NULL,
    "revokedAt" timestamptz(3),
    CHECK ("expiresAt" > "createdAt")
);
CREATE INDEX "Session_userId_revokedAt_idx" ON security."Session" ("userId","revokedAt");
CREATE INDEX "Session_expiresAt_idx" ON security."Session" ("expiresAt");

CREATE TABLE security."RefreshToken" (
    "tokenHash" char(64) PRIMARY KEY CHECK ("tokenHash" ~ '^[a-f0-9]{64}$'),
    "sessionId" uuid NOT NULL REFERENCES security."Session"(id) ON DELETE RESTRICT ON UPDATE CASCADE,
    "createdAt" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" timestamptz(3) NOT NULL,
    "revokedAt" timestamptz(3),
    "userAgent" varchar(255) NOT NULL,
    CHECK ("expiresAt" > "createdAt")
);
CREATE UNIQUE INDEX one_unrotated_refresh_per_session ON security."RefreshToken" ("sessionId") WHERE "revokedAt" IS NULL;
CREATE INDEX "RefreshToken_sessionId_revokedAt_idx" ON security."RefreshToken" ("sessionId","revokedAt");
CREATE INDEX "RefreshToken_expiresAt_idx" ON security."RefreshToken" ("expiresAt");

CREATE TABLE security."LoginBucket" (
    key char(64) NOT NULL,
    "window" timestamptz(3) NOT NULL,
    attempts integer NOT NULL DEFAULT 1 CHECK (attempts > 0),
    PRIMARY KEY (key,"window")
);
CREATE INDEX "LoginBucket_window_idx" ON security."LoginBucket" ("window");

CREATE TABLE security."Building" (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name varchar(80) NOT NULL UNIQUE);
CREATE TABLE security."Device" (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name varchar(80) NOT NULL UNIQUE,
    "buildingId" uuid NOT NULL REFERENCES security."Building"(id) ON DELETE RESTRICT ON UPDATE CASCADE,
    status security."DeviceStatus" NOT NULL DEFAULT 'OFFLINE',
    "ipAddress" varchar(45) NOT NULL,
    "macAddress" varchar(17) NOT NULL CHECK ("macAddress" ~ '^[a-f0-9]{2}(:[a-f0-9]{2}){5}$'),
    "firmwareVersion" varchar(80) NOT NULL,
    "deletedAt" timestamptz(3)
);
CREATE INDEX "Device_buildingId_deletedAt_idx" ON security."Device" ("buildingId","deletedAt");

CREATE TABLE security."Alert" (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "deviceId" uuid NOT NULL REFERENCES security."Device"(id) ON DELETE RESTRICT ON UPDATE CASCADE,
    title varchar(140) NOT NULL,
    "createdAt" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" timestamptz(3),
    CHECK ("resolvedAt" IS NULL OR "resolvedAt" >= "createdAt")
);
CREATE INDEX "Alert_resolvedAt_createdAt_idx" ON security."Alert" ("resolvedAt","createdAt");

CREATE TABLE security."DeviceCommand" (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "deviceId" uuid NOT NULL REFERENCES security."Device"(id) ON DELETE RESTRICT ON UPDATE CASCADE,
    "submittedBy" uuid NOT NULL,
    kind varchar(30) NOT NULL CHECK (kind = 'SIMULATED_REBOOT'),
    "createdAt" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "DeviceCommand_deviceId_createdAt_idx" ON security."DeviceCommand" ("deviceId","createdAt");

CREATE TABLE security."AuditLog" (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "userId" uuid NOT NULL,
    role security."Role" NOT NULL,
    action varchar(80) NOT NULL,
    "targetResourceId" varchar(100) NOT NULL,
    "ipAddress" varchar(45),
    timestamp timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    details jsonb
);
CREATE INDEX "AuditLog_timestamp_id_idx" ON security."AuditLog" (timestamp,id);
CREATE INDEX "AuditLog_userId_timestamp_idx" ON security."AuditLog" ("userId",timestamp);

CREATE FUNCTION security.reject_audit_mutation() RETURNS trigger LANGUAGE plpgsql
SET search_path = pg_catalog AS $$
BEGIN
    RAISE EXCEPTION 'AuditLog is append-only' USING ERRCODE = '42501';
END;
$$;
CREATE TRIGGER audit_append_only BEFORE UPDATE OR DELETE OR TRUNCATE ON security."AuditLog"
FOR EACH STATEMENT EXECUTE FUNCTION security.reject_audit_mutation();
ALTER TABLE security."AuditLog" ENABLE ALWAYS TRIGGER audit_append_only;

-- Out-of-band database writers get the same last-admin guarantee as API writers.
CREATE FUNCTION security.keep_active_admin() RETURNS trigger LANGUAGE plpgsql
SET search_path = pg_catalog AS $$
BEGIN
    IF OLD.role = 'SUPER_ADMIN' AND OLD."isActive" THEN
        IF TG_OP = 'UPDATE' AND NEW.role = 'SUPER_ADMIN' AND NEW."isActive" THEN RETURN NEW; END IF;
        PERFORM pg_advisory_xact_lock(80291142);
        IF NOT EXISTS (SELECT 1 FROM security."User" WHERE id <> OLD.id AND role = 'SUPER_ADMIN' AND "isActive") THEN
            RAISE EXCEPTION 'At least one active Super Admin must remain' USING ERRCODE = '23514';
        END IF;
    END IF;
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER keep_active_admin BEFORE UPDATE OF role,"isActive" OR DELETE ON security."User"
FOR EACH ROW EXECUTE FUNCTION security.keep_active_admin();
