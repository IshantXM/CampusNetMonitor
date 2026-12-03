from concurrent.futures import ThreadPoolExecutor
import json
import os
from pathlib import Path

from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
import pytest

from app.db import make_engine
from app.main import create_app


ROOT = Path(__file__).resolve().parents[3]
REPORT = {"location_id": "library-1", "category": "slow_network", "description": "Synthetic Wi-Fi complaint in the library"}


@pytest.fixture
def client(tmp_path):
    url = f"sqlite:///{(tmp_path / 'test.db').as_posix()}"
    engine = make_engine(url)
    with engine.connect() as connection:
        config = Config(str(ROOT / "services/api/alembic.ini"))
        config.attributes["connection"] = connection
        command.upgrade(config, "head")
    engine.dispose()
    with TestClient(create_app(url, enforce_gateway=False)) as client:
        yield client


def test_readiness_summary_and_schema(client):
    assert client.get("/health").json()["demo_mode"] is True
    assert client.get("/ready").json() == {"status": "ready"}
    summary = client.get("/api/v1/dashboard/summary").json()
    assert summary["active_incidents"] == summary["total_reports"] == 4
    assert summary["topology"]["is_demo"] is True
    assert len(client.get("/api/v1/incidents?status=open&limit=2&sort=oldest").json()) == 2
    schema = client.get("/openapi.json").json()
    assert schema["paths"]["/api/v1/diagnoses"]["post"]["responses"]["201"]["content"]["application/json"]["schema"] == {
        "$ref": "#/components/schemas/DiagnosisOut"
    }


def test_held_out_evaluation_is_bound_to_the_active_artifact(client):
    model = client.get("/api/v1/models/active").json()
    response = client.get("/api/v1/models/active/evaluation")
    assert response.status_code == 200
    evaluation = response.json()
    assert evaluation["model_version"] == model["version"]
    assert evaluation["model_sha256"] == model["sha256"]
    assert evaluation["test_captures"] == 1162 and evaluation["event_captures"] == 122
    assert len(evaluation["conditions"]) == 7
    assert evaluation["conditions"][0]["event_alerts"] == 16


def test_unpaired_evaluation_blocks_startup(tmp_path):
    model_path = tmp_path / "mesh-model.json"
    model_path.write_bytes((ROOT / "artifacts/mesh-model.json").read_bytes())
    evidence = json.loads((ROOT / "artifacts/mesh-evaluation.json").read_text())
    evidence["model_sha256"] = "0" * 64
    (tmp_path / "mesh-evaluation.json").write_text(json.dumps(evidence))
    with pytest.raises(RuntimeError, match="does not match"):
        with TestClient(create_app(f"sqlite:///{(tmp_path / 'db').as_posix()}", model_path, enforce_gateway=False)):
            pass


def test_report_validation_grouping_and_retrieval(client):
    rejected = client.post("/api/v1/reports", json={**REPORT, "location_id": "not-real"})
    assert rejected.status_code == 422
    assert rejected.headers["x-request-id"] == rejected.json()["request_id"]
    assert client.post("/api/v1/reports", json={**REPORT, "description": "    "}).status_code == 422
    one = client.post("/api/v1/reports", json=REPORT)
    two = client.post("/api/v1/reports", json=REPORT)
    assert one.status_code == two.status_code == 201
    one, two = one.json(), two.json()
    assert one["id"] != two["id"]
    assert one["incident_id"] == two["incident_id"]
    assert client.get(f"/api/v1/reports/{one['id']}").json() == one
    detail = client.get(f"/api/v1/incidents/{one['incident_id']}").json()
    assert detail["reports"] == 2 and len(detail["events"]) == len(detail["report_examples"]) == 2


def test_concurrent_reports_share_one_group(client):
    with ThreadPoolExecutor(max_workers=4) as pool:
        responses = list(pool.map(lambda _: client.post("/api/v1/reports", json=REPORT), range(8)))
    assert all(r.status_code == 201 for r in responses)
    incident_ids = {r.json()["incident_id"] for r in responses}
    assert len(incident_ids) == 1
    assert client.get(f"/api/v1/incidents/{incident_ids.pop()}").json()["reports"] == 8


def test_infrastructure_intake_grouping_filters_and_history(client):
    def submit(category, location="library-1"):
        return client.post("/api/v1/reports", json={**REPORT, "category": category, "location_id": location})

    assert any(row["id"] == "hostel-a" for row in client.get("/api/v1/dashboard/summary").json()["topology"]["locations"])
    cases = [("network_outage", "library-1"), ("power_outage", "library-1"), ("water_supply_issue", "library-1"),
             ("hostel_maintenance", "hostel-a"), ("hostel_maintenance", "hostel-a")]
    created = [submit(category, location) for category, location in cases]
    assert all(r.status_code == 201 for r in created)
    ids = [r.json()["incident_id"] for r in created]
    assert len(set(ids)) == 5
    assert submit("network_outage").json()["incident_id"] == ids[0]
    assert submit("network_outage", "engineering-2").json()["incident_id"] != ids[0]
    assert submit("hostel_maintenance").status_code == 422
    assert submit("other").status_code == 422
    for offset in range(2):
        response = client.get("/api/v1/incidents", params={"category": "hostel_maintenance", "status": "open",
                              "sort": "oldest", "limit": 1, "offset": offset})
        assert [row["id"] for row in response.json()] == [ids[3 + offset]]
    maintenance = f"/api/v1/incidents/{ids[3]}"
    assert client.post(f"{maintenance}/status", json={"status": "resolved"}).status_code == 409
    assert client.post(f"{maintenance}/status", json={"status": "acknowledged"}).status_code == 200
    assert client.post(f"{maintenance}/notes", json={"note": "Fictional inspection recorded"}).status_code == 201
    assert {e["kind"] for e in client.get(maintenance).json()["events"]} == {"report.received", "status.changed", "note.added"}
    assert client.get(f"/api/v1/incidents/{ids[4]}").json()["status"] == "open"
    assert [row["id"] for row in client.get("/api/v1/incidents?category=hostel_maintenance&status=open").json()] == [ids[4]]
    for incident_id in ids[1:]:
        response = client.post("/api/v1/diagnoses", json={"incident_id": incident_id, "sample_id": "mesh-event",
                               "available_modalities": ["traffic"]})
        assert response.status_code == 422
        assert client.get(f"/api/v1/incidents/{incident_id}").json()["predictions"] == []


def test_status_and_notes(client):
    base = "/api/v1/incidents/INC-DEMO-1"
    assert client.post(f"{base}/status", json={"status": "closed"}).status_code == 409
    for status in ("acknowledged", "investigating", "resolved", "closed"):
        response = client.post(f"{base}/status", json={"status": status})
        assert response.status_code == 200 and response.json()["status"] == status
    assert client.post(f"{base}/notes", json={"note": "Synthetic review complete"}).status_code == 201
    assert client.post("/api/v1/incidents/missing/status", json={"status": "resolved"}).status_code == 404
    assert len(client.get(base).json()["events"]) == 6


def test_inference_rejects_without_saving_then_persists_prediction(client, monkeypatch):
    payload = {"incident_id": "INC-DEMO-1", "sample_id": "mesh-event", "available_modalities": ["compute", "traffic"]}
    detail = "/api/v1/incidents/INC-DEMO-1"
    assert client.post("/api/v1/diagnoses", json={**payload, "available_modalities": []}).status_code == 422
    assert client.post("/api/v1/diagnoses", json={**payload, "available_modalities": ["traffic", "traffic"]}).status_code == 422
    assert client.post("/api/v1/diagnoses", json={**payload, "sample_id": "unknown"}).status_code == 404
    assert client.get(detail).json()["predictions"] == []
    response = client.post("/api/v1/diagnoses", json=payload)
    assert response.status_code == 201
    result = response.json()
    assert result["available_modalities"] == ["compute", "traffic"] and result["missing_modalities"] == ["memory"]
    assert result["provenance"]["documented_event"] and result["model"]["version"] == "1.0.0"
    assert set(result["evidence"]) == {"compute", "traffic"}
    assert result["score"] == pytest.approx(sum(result["evidence"].values()) / 2)
    assert client.get(detail).json()["predictions"][0]["prediction_id"] == result["prediction_id"]
    with monkeypatch.context() as patch:
        patch.delitem(client.app.state.model.data["thresholds"], "compute+traffic")
        assert client.post("/api/v1/diagnoses", json=payload).status_code == 503
    assert len(client.get(detail).json()["predictions"]) == 1


def test_bounded_body_and_content_type(client):
    assert client.post("/api/v1/reports", content="text").status_code == 415
    rejected = client.post("/api/v1/reports", json={"value": "x" * 9000})
    assert rejected.status_code == 413
    assert rejected.json()["request_id"] == rejected.headers["x-request-id"]


@pytest.mark.skipif(not os.getenv("TEST_POSTGRES_URL"), reason="requires dedicated integration database")
def test_postgres_release_workflow(monkeypatch):
    url = os.environ["TEST_POSTGRES_URL"]
    monkeypatch.setenv("DATABASE_URL", url)
    command.upgrade(Config(str(ROOT / "services/api/alembic.ini")), "head")
    with TestClient(create_app(url, enforce_gateway=False)) as client:
        with ThreadPoolExecutor(max_workers=4) as pool:
            responses = list(pool.map(lambda _: client.post("/api/v1/reports", json=REPORT), range(8)))
        assert all(r.status_code == 201 for r in responses)
        incident_ids = {r.json()["incident_id"] for r in responses}
        assert len(incident_ids) == 1
        incident_id = incident_ids.pop()
        result = client.post("/api/v1/diagnoses", json={"incident_id": incident_id, "sample_id": "mesh-event",
                                                       "available_modalities": ["memory"]})
        assert result.status_code == 201
