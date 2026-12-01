"""Publish a compact held-out evaluation sidecar bound to the model artifact."""

import argparse
import csv
from hashlib import sha256
import json
from pathlib import Path
from statistics import mean, stdev


def publish(run, artifact):
    model_bytes = artifact.read_bytes()
    model = json.loads(model_bytes)
    counts = json.loads((run / "audit.json").read_text(encoding="utf-8"))["paired_counts"]
    with (run / "metrics.csv").open(newline="", encoding="utf-8") as handle:
        metrics = list(csv.DictReader(handle))
    conditions = []
    for views in model["thresholds"]:
        matching = [record for record in metrics if record["views"] == views]
        learned = {}
        for method in ("constant", "isolation_forest", "standard", "dropout"):
            scores = [float(row["ap"]) for row in matching if row["method"] == method]
            if not scores:
                raise ValueError(f"Missing run for {method}: {views}")
            learned[method] = {"mean_ap": mean(scores), "sd_ap": stdev(scores) if len(scores) > 1 else None}
        deployed = next(row for row in matching if row["method"] == "dropout" and int(row["seed"]) == model["seed"])
        if abs(float(deployed["threshold"]) - model["thresholds"][views]) > 1e-12:
            raise ValueError(f"Validation threshold does not match the deployed model: {views}")
        conditions.append({"views": views.split("+"), "methods": learned,
                           "event_alerts": int(deployed["event_alerts"]),
                           "outside_alerts": int(deployed["outside_alerts"])})
    result = {"model_version": model["version"], "model_sha256": sha256(model_bytes).hexdigest(),
              "dataset": model["dataset"], "evaluation": "documented_event_window", "test_captures": counts["test"],
              "event_captures": counts["event"], "deployed_seed": model["seed"],
              "paired_seeds": sorted({int(row["seed"]) for row in metrics if row["method"] == "standard"}),
              "conditions": conditions}
    artifact.with_name("mesh-evaluation.json").write_text(json.dumps(result, indent=2, allow_nan=False) + "\n", encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--run", type=Path, default=Path("artifacts/mesh-study"))
    parser.add_argument("--artifact", type=Path, default=Path("artifacts/mesh-model.json"))
    args = parser.parse_args()
    publish(args.run, args.artifact)
