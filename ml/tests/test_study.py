import csv
import gzip
import json
from pathlib import Path

import numpy as np
import pandas as pd

from app.model import MeshModel
from ml.campusnet.publish_evaluation import publish
from ml.campusnet.study import masks, packed, split


ROOT = Path(__file__).resolve().parents[2]


def test_holdout_embargo_and_event_boundaries():
    config = json.loads((ROOT / "ml/configs/mesh.json").read_text())
    index = pd.to_datetime(["2021-04-01 00:00:00", "2021-04-05 00:00:00", "2021-04-05 02:00:00",
                            "2021-04-11 00:00:00", "2021-04-14 00:00:00", "2021-04-14 02:00:00",
                            "2021-04-14 17:50:00", "2021-04-14 17:55:00"], utc=True)
    manifest, train, val, test, event = split(pd.DataFrame(index=index), config)
    assert (train.astype(int) + val + test <= 1).all()
    assert manifest.split.tolist() == ["train", "embargo", "validation", "embargo", "test", "test", "test", "test"]
    assert event.tolist() == [False, False, False, False, False, True, True, False]


def test_masks_are_nonempty_and_hide_all_view_features():
    assert len({tuple(row) for row in masks(3)}) == 7
    assert all(row.any() for row in masks(3))
    result = packed(np.array([[7, 8, 9]]), np.array([[True, False]]), np.array([0, 1, 1]))
    np.testing.assert_array_equal(result, [[7, 0, 0, 1, 0]])


def test_export_matches_held_out_predictions_for_every_mask():
    model = MeshModel(ROOT / "artifacts/mesh-model.json", "1.0.0")
    checked = set()
    sample_dates = {sample["captured_at"].replace("T", " "): key for key, sample in model.samples.items()}
    with gzip.open(ROOT / "artifacts/mesh-study/predictions.csv.gz", "rt", newline="") as file:
        for item in csv.DictReader(file):
            sample_id = sample_dates.get(item["capture_utc"])
            if item["method"] == "dropout" and item["seed"] == "17" and sample_id:
                result = model.predict(sample_id, item["views"].split("+"))
                np.testing.assert_allclose(result["score"], float(item["score"]), rtol=1e-12)
                assert (result["outcome"] == "anomaly_flagged") == (item["alert"] == "True")
                checked.add((sample_id, item["views"]))
    assert len(checked) == 14


def test_public_evaluation_regenerates_from_saved_experiment(tmp_path):
    artifact = tmp_path / "mesh-model.json"
    artifact.write_bytes((ROOT / "artifacts/mesh-model.json").read_bytes())
    publish(ROOT / "artifacts/mesh-study", artifact)
    actual = json.loads(artifact.with_name("mesh-evaluation.json").read_text())
    expected = json.loads((ROOT / "artifacts/mesh-evaluation.json").read_text())
    assert actual == expected
