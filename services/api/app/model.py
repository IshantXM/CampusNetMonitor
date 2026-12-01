from hashlib import sha256
from itertools import combinations
import json

import numpy as np


LIMITATIONS = [
    "Research sample from GuifiSants; not collected at this synthetic campus and not paired with its reports.",
    "The score is reconstruction error, not a calibrated probability or verified root cause.",
    "Evaluated on one documented gateway event; below threshold does not establish normal operation.",
]


class MeshModel:
    def __init__(self, path, expected_version):
        raw = path.read_bytes()
        self.checksum = sha256(raw).hexdigest()
        self.data = json.loads(raw)
        if self.data["version"] != expected_version or self.data["task"] != "anomaly_detection":
            raise ValueError("Configured research model version or task is incompatible")
        self.views = self.data["views"]
        self.view_ids = np.array(self.data["view_ids"])
        self.w1, self.w2 = map(np.array, self.data["weights"])
        self.b1, self.b2 = map(np.array, self.data["biases"])
        self.samples = {sample["id"]: sample for sample in self.data["samples"]}
        if not self.samples or not self.views:
            raise ValueError("Artifact has no approved samples or modalities")
        for sample in self.samples:
            for size in range(1, len(self.views) + 1):
                for available in combinations(self.views, size):
                    self.predict(sample, available)

    def metadata(self):
        return {**{key: self.data[key] for key in ("name", "version", "task", "dataset", "source_doi", "seed")},
                "sha256": self.checksum, "modalities": self.views, "limitations": LIMITATIONS,
                "samples": [{key: value for key, value in sample.items() if key != "scaled_values"}
                            for sample in self.samples.values()]}

    def predict(self, sample_id, available):
        sample = self.samples[sample_id]
        available = [view for view in self.views if view in available]
        if not available:
            raise ValueError("Select at least one telemetry view")
        present = np.isin(self.views, available)
        observed = present[self.view_ids]
        x = np.asarray(sample["scaled_values"], dtype=float)
        y = np.tanh(np.r_[x * observed, present] @ self.w1 + self.b1) @ self.w2 + self.b2
        error = (x - y) ** 2
        score = float(np.mean(error[observed]))
        threshold = float(self.data["thresholds"]["+".join(available)])
        if not np.isfinite([score, threshold]).all():
            raise ValueError("Non-finite inference output")
        return {"model": {"name": self.data["name"], "version": self.data["version"], "sha256": self.checksum},
                "task": self.data["task"], "outcome": "anomaly_flagged" if score > threshold else "below_threshold",
                "score": score, "threshold": threshold, "available_modalities": available,
                "missing_modalities": [view for view in self.views if view not in available],
                "evidence": {view: float(np.mean(error[self.view_ids == i]))
                             for i, view in enumerate(self.views) if present[i]},
                "provenance": {"sample_id": sample_id, "dataset": self.data["dataset"],
                               "source_doi": self.data["source_doi"], "captured_at": sample["captured_at"],
                               "documented_event": sample["documented_event"]}, "limitations": LIMITATIONS}
