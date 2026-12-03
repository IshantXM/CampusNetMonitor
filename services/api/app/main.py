from collections import deque
from contextlib import asynccontextmanager
from datetime import datetime, timezone
import json
import logging
import os
from pathlib import Path
from threading import Lock
from time import monotonic
from typing import Annotated, Literal
from uuid import uuid4

from fastapi import Depends, FastAPI, HTTPException, Query, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.concurrency import run_in_threadpool
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import func, select, text, update
from sqlalchemy.exc import IntegrityError, SQLAlchemyError

from .db import Event, Group, Incident, Location, ModelVersion, Prediction, Report, db_url, iso, make_engine, now, sessions
from .gateway_auth import audit_change, authenticate
from .model import MeshModel


log = logging.getLogger("uvicorn.error")
Category = Literal["slow_network", "cannot_connect", "weak_signal", "disconnects", "network_outage",
                   "power_outage", "water_supply_issue", "hostel_maintenance"]
NETWORK_CATEGORIES = {"slow_network", "cannot_connect", "weak_signal", "disconnects", "network_outage"}
HOSTEL = ("hostel-a", "Hostel A", "Common Area")
Status = Literal["open", "acknowledged", "investigating", "resolved", "closed"]
View = Literal["compute", "memory", "traffic"]
TRANSITIONS = {"open": "acknowledged", "acknowledged": "investigating", "investigating": "resolved", "resolved": "closed"}
LOCATIONS = (
    ("engineering-2", "Engineering Block", "Floor 2"), ("library-1", "Central Library", "Floor 1"),
    ("centre-ground", "Student Centre", "Ground"), ("engineering-3", "Engineering Block", "Floor 3"),
)
TOPOLOGY = {"is_demo": True, "root": "Synthetic campus core", "locations": [
    {"id": key, "building": building, "floor": floor} for key, building, floor in (*LOCATIONS, HOSTEL)
]}


class LimitBody:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["method"] not in {"POST", "PATCH"}:
            await self.app(scope, receive, send)
            return
        data = bytearray()
        while True:
            message = await receive()
            if message["type"] == "http.disconnect":
                return
            data.extend(message.get("body", b""))
            if len(data) > 8192:
                request_id = uuid4().hex
                reply = JSONResponse({"detail": "Request body is too large", "request_id": request_id},
                                     status_code=413, headers={"X-Request-ID": request_id})
                await reply(scope, receive, send)
                return
            if not message.get("more_body", False):
                break
        sent = False

        async def replay():
            nonlocal sent
            if sent:
                return await receive()
            sent = True
            return {"type": "http.request", "body": bytes(data), "more_body": False}

        await self.app(scope, replay, send)


def seed(db):
    key, building, floor = HOSTEL
    if not db.get(Location, key):
        db.add(Location(id=key, building=building, floor=floor))
    for i, (key, building, floor) in enumerate(LOCATIONS):
        if db.get(Location, key):
            continue
        category, title, severity, status = (
            ("disconnects", "Intermittent Wi-Fi in Engineering Block", "high", "open"),
            ("slow_network", "Slow connection near the library", "medium", "investigating"),
            ("cannot_connect", "Cannot connect in the Student Centre", "high", "open"),
            ("weak_signal", "Weak coverage in the Lab Wing", "low", "acknowledged"),
        )[i]
        location = Location(id=key, building=building, floor=floor)
        db.add(location)
        incident = db.get(Incident, f"INC-DEMO-{i + 1}")
        if not incident:
            incident = Incident(id=f"INC-DEMO-{i + 1}", title=title, building=building, floor=floor,
                                category=category, severity=severity, status=status, reports=1)
            db.add(incident)
        db.flush()
        db.add(Report(id=str(uuid4()), incident_id=incident.id, location_id=key, category=category,
                      description=f"Synthetic example: {title.lower()} during a scheduled lab session."))
        db.add(Event(id=str(uuid4()), incident_id=incident.id, kind="fixture.seeded", note="Synthetic campus example"))
        if status != "open":
            db.add(Event(id=str(uuid4()), incident_id=incident.id, kind="status.changed",
                         note=f"open -> {status} (synthetic fixture)"))
    db.commit()


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class ReportIn(Input):
    location_id: str = Field(min_length=1, max_length=40)
    category: Category
    description: str = Field(min_length=8, max_length=500)


class StatusIn(Input):
    status: Status
    note: str = Field(default="", max_length=500)


class NoteIn(Input):
    note: str = Field(min_length=1, max_length=500)


class DiagnosisIn(Input):
    incident_id: str = Field(min_length=1, max_length=40)
    sample_id: str = Field(min_length=1, max_length=40)
    available_modalities: list[View] = Field(min_length=1, max_length=3)


class ModelRef(BaseModel):
    name: str
    version: str
    sha256: str


class Provenance(BaseModel):
    sample_id: str
    dataset: str
    source_doi: str
    captured_at: datetime
    documented_event: bool


class DiagnosisOut(BaseModel):
    prediction_id: str
    created_at: datetime
    model: ModelRef
    task: Literal["anomaly_detection"]
    outcome: Literal["anomaly_flagged", "below_threshold"]
    score: float
    threshold: float
    available_modalities: list[View]
    missing_modalities: list[View]
    evidence: dict[View, float]
    provenance: Provenance
    limitations: list[str]


class LocationOut(BaseModel):
    id: str
    building: str
    floor: str


class TopologyOut(BaseModel):
    is_demo: Literal[True]
    root: str
    locations: list[LocationOut]


class SummaryOut(BaseModel):
    demo_mode: Literal[True]
    active_incidents: int
    total_reports: int
    topology: TopologyOut


class IncidentOut(LocationOut):
    title: str
    category: Category
    severity: Literal["low", "medium", "high"]
    status: Status
    reports: int
    created_at: datetime
    is_demo: Literal[True]
    next_status: Status | None


class ReportOut(BaseModel):
    id: str
    incident_id: str
    location_id: str
    category: Category
    description: str
    created_at: datetime
    is_demo: Literal[True]


class EventOut(BaseModel):
    id: str
    kind: str
    note: str
    created_at: datetime


class DetailOut(IncidentOut):
    report_examples: list[ReportOut]
    events: list[EventOut]
    predictions: list[DiagnosisOut]


class SampleOut(BaseModel):
    id: str
    captured_at: datetime
    documented_event: bool


class ActiveModelOut(ModelRef):
    task: Literal["anomaly_detection"]
    dataset: str
    source_doi: str
    seed: int
    modalities: list[View]
    samples: list[SampleOut]
    limitations: list[str]


class EvaluationMethod(BaseModel):
    mean_ap: float = Field(ge=0, le=1)
    sd_ap: float | None = Field(ge=0, le=1)


class EvaluationCondition(BaseModel):
    views: list[View] = Field(min_length=1, max_length=3)
    methods: dict[Literal["constant", "isolation_forest", "standard", "dropout"], EvaluationMethod]
    event_alerts: int = Field(ge=0)
    outside_alerts: int = Field(ge=0)


class EvaluationOut(BaseModel):
    model_version: str
    model_sha256: str
    dataset: str
    evaluation: Literal["documented_event_window"]
    test_captures: int = Field(gt=0)
    event_captures: int = Field(gt=0)
    deployed_seed: int
    paired_seeds: list[int]
    conditions: list[EvaluationCondition] = Field(min_length=7, max_length=7)


def incident_json(row):
    return {**{k: getattr(row, k) for k in ("id", "title", "building", "floor", "category", "severity", "status", "reports")},
            "created_at": iso(row.created_at), "is_demo": True, "next_status": TRANSITIONS.get(row.status)}


def report_json(row):
    return {**{k: getattr(row, k) for k in ("id", "incident_id", "location_id", "category", "description")},
            "created_at": iso(row.created_at), "is_demo": True}


def require_incident(db, incident_id):
    row = db.get(Incident, incident_id)
    if not row:
        raise HTTPException(404, "Incident not found")
    return row


def create_app(database_url=None, model_path=None, *, enforce_gateway=True):
    production = os.getenv("APP_ENV", "development") == "production"
    url = database_url or db_url()
    if production and (not os.getenv("DATABASE_URL") or not url.startswith("postgresql+psycopg://")):
        raise RuntimeError("Production requires a PostgreSQL DATABASE_URL")
    if os.getenv("DEMO_MODE", "true").lower() != "true":
        raise RuntimeError("This release supports synthetic campus demo mode only")
    engine = make_engine(url)
    session_factory = sessions(engine)
    mutation_times = deque()
    rate_lock = Lock()
    rate_limit = int(os.getenv("DEMO_WRITES_PER_MINUTE", "60"))
    bucket_size = int(os.getenv("REPORT_BUCKET_MINUTES", "60"))
    if rate_limit < 1 or not 1 <= bucket_size <= 1440:
        raise RuntimeError("Invalid demo write limit or report bucket size")

    @asynccontextmanager
    async def lifespan(app):
        if enforce_gateway:
            try:
                app.state.gateway_key = bytes.fromhex(os.environ["GATEWAY_SECRET"])
                if len(app.state.gateway_key) != 32 or engine.dialect.name != "postgresql":
                    raise ValueError
            except (ValueError, KeyError):
                raise RuntimeError("Configure a 32-byte gateway signing key and PostgreSQL") from None
        configured_dir = os.getenv("MODEL_DIR")
        model_dir = Path(configured_dir) if configured_dir else Path(__file__).resolve().parents[3] / "artifacts"
        artifact = model_path or model_dir / "mesh-model.json"
        app.state.model = MeshModel(artifact, os.getenv("MODEL_VERSION", "1.0.0"))
        model = app.state.model
        evidence = EvaluationOut.model_validate_json(artifact.with_name("mesh-evaluation.json").read_bytes())
        if evidence.model_sha256 != model.checksum or evidence.model_version != model.data["version"]:
            raise RuntimeError("Held-out evaluation does not match the configured model artifact")
        if (evidence.event_captures >= evidence.test_captures
                or evidence.deployed_seed != model.data["seed"] or evidence.dataset != model.data["dataset"]
                or {"+".join(condition.views) for condition in evidence.conditions} != set(model.data["thresholds"])
                or any(condition.event_alerts > evidence.event_captures
                       or condition.outside_alerts > evidence.test_captures - evidence.event_captures
                       or len(condition.methods) != 4 for condition in evidence.conditions)):
            raise RuntimeError("Held-out evaluation contains inconsistent conditions or operating-point counts")
        app.state.evaluation = evidence
        with session_factory() as db:
            row = db.scalar(select(ModelVersion).where(ModelVersion.version == model.data["version"]))
            if row and row.sha256 != model.checksum:
                raise RuntimeError("A different artifact is registered for this model version")
            if not row:
                db.add(ModelVersion(sha256=model.checksum, version=model.data["version"], metadata_json=model.metadata()))
            seed(db)
        yield
        engine.dispose()

    def get_db():
        with session_factory() as db:
            yield db

    async def check_gateway(request: Request, db=Depends(get_db)):
        if enforce_gateway:
            body = await request.body() if request.method in {"POST", "PATCH"} else b""
            await run_in_threadpool(authenticate, request, db, request.app.state.gateway_key, body)

    app = FastAPI(title="CampusNetMirror API", version="1.0.0", lifespan=lifespan, dependencies=[Depends(check_gateway)],
                  docs_url=None if production else "/docs", redoc_url=None if production else "/redoc")
    app.add_middleware(LimitBody)
    app.add_middleware(CORSMiddleware,
                       allow_origins=[origin.strip() for origin in os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",")
                                      if origin.strip() and origin.strip() != "*"],
                       allow_methods=["GET", "POST", "PATCH"], allow_headers=["Content-Type"],
                       expose_headers=["X-Request-ID"])

    def response_error(request, status, detail):
        return JSONResponse({"detail": detail, "request_id": request.state.request_id}, status_code=status)

    @app.exception_handler(RequestValidationError)
    async def invalid_request(request, exc):
        fields = sorted({".".join(map(str, item["loc"])) for item in exc.errors()})
        return response_error(request, 422, f"Check these inputs: {', '.join(fields)}")

    @app.exception_handler(HTTPException)
    async def http_error(request, exc):
        return response_error(request, exc.status_code, exc.detail)

    @app.exception_handler(SQLAlchemyError)
    async def db_error(request, _):
        return response_error(request, 503, "Storage is unavailable; try again later")

    @app.middleware("http")
    async def request_context(request: Request, call_next):
        request.state.request_id = uuid4().hex
        start = monotonic()
        response = None
        if request.method in {"POST", "PATCH"}:
            if not request.headers.get("content-type", "").lower().startswith("application/json"):
                response = response_error(request, 415, "Send application/json")
            else:
                with rate_lock:
                    while mutation_times and mutation_times[0] <= start - 60:
                        mutation_times.popleft()
                    if len(mutation_times) >= rate_limit:
                        response = response_error(request, 429, "Demo write limit reached; try again in one minute")
                        response.headers["Retry-After"] = "60"
                    else:
                        mutation_times.append(start)
        if response is None:
            try:
                response = await call_next(request)
            except Exception as exc:
                log.error("request_failed category=%s", type(exc).__name__)
                response = response_error(request, 500, "Unable to complete request")
        response.headers.setdefault("X-Request-ID", request.state.request_id)
        route = request.scope.get("route")
        log.info(json.dumps({"request_id": response.headers["X-Request-ID"], "route": getattr(route, "path", "unmatched"),
                             "status": response.status_code, "latency_ms": round((monotonic() - start) * 1000, 2),
                             "model_version": getattr(app.state, "model", None).data["version"] if hasattr(app.state, "model") else None}))
        return response

    @app.get("/health")
    def health():
        return {"status": "ok", "demo_mode": True}

    @app.get("/ready")
    def ready(db=Depends(get_db)):
        db.execute(text("SELECT 1"))
        if not hasattr(app.state, "model"):
            raise HTTPException(503, "Model unavailable")
        return {"status": "ready"}

    @app.get("/api/v1/dashboard/summary", response_model=SummaryOut)
    def summary(db=Depends(get_db)):
        active = db.scalar(select(func.count()).select_from(Incident).where(Incident.status.in_(TRANSITIONS.keys() - {"resolved"})))
        reports = db.scalar(select(func.count()).select_from(Report))
        return {"demo_mode": True, "active_incidents": active, "total_reports": reports, "topology": TOPOLOGY}

    @app.get("/api/v1/incidents", response_model=list[IncidentOut])
    def list_incidents(status: Status | None = None, sort: Literal["newest", "oldest"] = "newest",
                       limit: Annotated[int, Query(ge=1, le=100)] = 50, offset: Annotated[int, Query(ge=0)] = 0,
                       category: Category | None = None, db=Depends(get_db)):
        query = select(Incident)
        if status:
            query = query.where(Incident.status == status)
        if category:
            query = query.where(Incident.category == category)
        order = Incident.created_at.desc() if sort == "newest" else Incident.created_at.asc()
        return [incident_json(row) for row in db.scalars(query.order_by(order, Incident.id).limit(limit).offset(offset))]

    @app.post("/api/v1/reports", status_code=201, response_model=ReportOut)
    def create_report(payload: ReportIn, db=Depends(get_db)):
        if db.bind.dialect.name == "sqlite":
            # SQLite's legacy driver does not open a transaction for SELECT or SAVEPOINT.
            db.execute(text("BEGIN IMMEDIATE"))
        location = db.get(Location, payload.location_id)
        if not location:
            raise HTTPException(422, "Select an existing synthetic campus location")
        maintenance = payload.category == "hostel_maintenance"
        if maintenance and location.id != HOSTEL[0]:
            raise HTTPException(422, "Select a hostel location for maintenance")
        stamp = now()
        key = f"{location.id}:{payload.category}:{int(stamp.timestamp()) // (60 * bucket_size)}"
        def new_incident():
            return Incident(id=str(uuid4()), title=f"{payload.category.replace('_', ' ').title()} · {location.building}",
                            building=location.building, floor=location.floor, category=payload.category, created_at=stamp)

        if maintenance:
            row = new_incident()
            db.add(row)
            db.flush()
            incident_id = row.id
        else:
            group = db.get(Group, key)
            if group is None:
                try:
                    with db.begin_nested():
                        row = new_incident()
                        db.add(row)
                        db.flush()
                        group = Group(key=key, incident_id=row.id)
                        db.add(group)
                        db.flush()
                except IntegrityError:
                    group = db.get(Group, key)
                    if group is None:
                        raise
            incident_id = group.incident_id
        report = Report(id=str(uuid4()), incident_id=incident_id, location_id=location.id,
                        category=payload.category, description=payload.description, created_at=stamp)
        db.add(report)
        db.execute(update(Incident).where(Incident.id == incident_id).values(reports=Incident.reports + 1))
        db.add(Event(id=str(uuid4()), incident_id=incident_id, kind="report.received", note="Synthetic report received"))
        audit_change(db, "report:create", report.id)
        db.commit()
        return report_json(report)

    @app.get("/api/v1/reports/{report_id}", response_model=ReportOut)
    def get_report(report_id: str, db=Depends(get_db)):
        row = db.get(Report, report_id)
        if not row:
            raise HTTPException(404, "Report not found")
        return report_json(row)

    @app.get("/api/v1/incidents/{incident_id}", response_model=DetailOut)
    def incident_detail(incident_id: str, db=Depends(get_db)):
        incident = require_incident(db, incident_id)
        events = db.scalars(select(Event).where(Event.incident_id == incident_id).order_by(Event.created_at.desc(), Event.id).limit(50))
        reports = db.scalars(select(Report).where(Report.incident_id == incident_id).order_by(Report.created_at.desc(), Report.id).limit(50))
        predictions = db.scalars(select(Prediction).where(Prediction.incident_id == incident_id)
                                 .order_by(Prediction.created_at.desc(), Prediction.id).limit(20))
        return {**incident_json(incident), "report_examples": [report_json(row) for row in reports],
                "events": [{"id": row.id, "kind": row.kind, "note": row.note, "created_at": iso(row.created_at)} for row in events],
                "predictions": [{"prediction_id": row.id, "created_at": iso(row.created_at), **row.result} for row in predictions]}

    @app.post("/api/v1/incidents/{incident_id}/status", response_model=IncidentOut)
    @app.patch("/api/v1/incidents/{incident_id}/status", include_in_schema=False)
    def update_status(incident_id: str, payload: StatusIn, db=Depends(get_db)):
        incident = require_incident(db, incident_id)
        previous = incident.status
        if payload.status != TRANSITIONS.get(previous):
            raise HTTPException(409, f"Cannot move incident from {previous} to {payload.status}")
        result = db.execute(update(Incident).where(Incident.id == incident_id, Incident.status == previous)
                            .values(status=payload.status))
        if result.rowcount != 1:
            raise HTTPException(409, "Incident changed; refresh and try again")
        note = f"{previous} → {payload.status}" + (f": {payload.note}" if payload.note else "")
        db.add(Event(id=str(uuid4()), incident_id=incident_id, kind="status.changed", note=note))
        audit_change(db, "incident:status_change", incident_id)
        db.commit()
        return incident_json(incident)

    @app.post("/api/v1/incidents/{incident_id}/notes", status_code=201, response_model=EventOut)
    def add_note(incident_id: str, payload: NoteIn, db=Depends(get_db)):
        require_incident(db, incident_id)
        row = Event(id=str(uuid4()), incident_id=incident_id, kind="note.added", note=payload.note)
        db.add(row)
        audit_change(db, "incident:add_note", incident_id)
        db.commit()
        return {"id": row.id, "kind": row.kind, "note": row.note, "created_at": iso(row.created_at)}

    @app.get("/api/v1/models/active", response_model=ActiveModelOut)
    def active_model():
        return app.state.model.metadata()

    @app.get("/api/v1/models/active/evaluation", response_model=EvaluationOut)
    def active_evaluation():
        return app.state.evaluation

    @app.post("/api/v1/diagnoses", response_model=DiagnosisOut, status_code=201)
    def diagnose(payload: DiagnosisIn, db=Depends(get_db)):
        if require_incident(db, payload.incident_id).category not in NETWORK_CATEGORIES:
            raise HTTPException(422, "Archived scoring is available for network incidents only")
        model = app.state.model
        if payload.sample_id not in model.samples:
            raise HTTPException(404, "Approved sample not found")
        if len(set(payload.available_modalities)) != len(payload.available_modalities):
            raise HTTPException(422, "Select each telemetry view at most once")
        try:
            result = model.predict(payload.sample_id, payload.available_modalities)
        except (ValueError, KeyError, IndexError):
            raise HTTPException(503, "Model cannot score this input; no prediction was saved") from None
        row = Prediction(id=str(uuid4()), incident_id=payload.incident_id, model_sha256=model.checksum,
                         sample_id=payload.sample_id, result=result, created_at=datetime.now(timezone.utc))
        response = DiagnosisOut(prediction_id=row.id, created_at=row.created_at, **result)
        db.add(row)
        audit_change(db, "diagnosis:create", row.id)
        db.commit()
        return response

    return app


app = create_app()
