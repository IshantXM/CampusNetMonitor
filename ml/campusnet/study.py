"""Reproduce the chronological, paired missing-view study from the pinned scalar file."""

import argparse
import hashlib
import itertools
import json
import time
from pathlib import Path

import matplotlib
import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest
from sklearn.metrics import average_precision_score, roc_auc_score
from sklearn.neural_network import MLPRegressor
from threadpoolctl import threadpool_limits

from .publish_evaluation import publish

matplotlib.use("Agg")


def save(path, data):
    path.write_text(json.dumps(data, indent=2, allow_nan=False) + "\n", encoding="utf-8")


def audit(config, source):
    with source.open("rb") as file:
        if hashlib.file_digest(file, "md5").hexdigest() != config["md5"]:
            raise ValueError("Source does not match the pinned dataset release")
    header = pd.read_csv(source, nrows=0).columns
    groups = {}
    for view, features in config["modalities"].items():
        for feature in features:
            prefix = feature + "-"
            columns = [c for c in header if c.startswith(prefix) and c[len(prefix):].isdigit()]
            if not columns:
                raise ValueError(f"Missing expected source feature: {feature}")
            groups[view, feature] = columns
    raw = pd.read_csv(source, usecols=[header[0], *sorted(set(sum(groups.values(), [])))])
    stamp = pd.to_datetime(raw.pop(header[0]), format="%Y-%m-%d %H:%M:%S", utc=True)
    if stamp.duplicated().any() or not stamp.is_monotonic_increasing:
        raise ValueError("Source timestamps must be unique and sorted")
    frame = pd.DataFrame(index=stamp)
    for (view, feature), columns in groups.items():
        values = raw[columns].apply(pd.to_numeric, errors="raise").replace([np.inf, -np.inf], np.nan)
        for label, quantile in [("median", 0.5), ("p90", 0.9)]:
            frame[f"{view}:{feature}:{label}"] = values.quantile(quantile, axis=1).to_numpy()
    empty = frame.isna().all(axis=1)
    duplicate = frame.duplicated() & ~empty
    summary = {
        "source_rows": len(raw), "source_columns": len(header), "selected_raw_columns": raw.shape[1],
        "source_md5": config["md5"], "empty_rows": int(empty.sum()), "later_exact_duplicates": int(duplicate.sum()),
        "source_null_fraction": float(raw.isna().to_numpy().mean()),
        "aggregate_feature_missing": frame.isna().sum().to_dict(),
        "first_capture_utc": str(stamp.iloc[0]), "last_capture_utc": str(stamp.iloc[-1]),
    }
    return frame.loc[~(empty | duplicate)], summary


def split(frame, config):
    ts = {k: pd.Timestamp(config[k], tz="UTC") for k in (
        "train_end", "validation_start", "validation_end", "test_start", "event_start", "event_end"
    )}
    train = frame.index < ts["train_end"]
    validation = (frame.index >= ts["validation_start"]) & (frame.index < ts["validation_end"])
    test = frame.index >= ts["test_start"]
    event = (frame.index >= ts["event_start"]) & (frame.index <= ts["event_end"])
    if not (train.any() and validation.any() and test.any() and event.any()) or (event & ~test).any():
        raise ValueError("Invalid or empty chronological split")
    manifest = pd.DataFrame({"split": np.select([train, validation, test], ["train", "validation", "test"],
                                                 default="embargo"), "documented_event": event}, index=frame.index)
    return manifest, train, validation, test, event


def packed(x, present, view_ids):
    return np.concatenate((x * present[:, view_ids], present), axis=1)


def masks(n):
    return [np.array([i in chosen for i in range(n)])
            for size in range(n, 0, -1) for chosen in itertools.combinations(range(n), size)]


def evaluate(config, source, out, artifact):
    frame, summary = audit(config, source)
    manifest, train, val, test, event = split(frame, config)
    out.mkdir(parents=True, exist_ok=True)
    artifact.parent.mkdir(parents=True, exist_ok=True)
    save(out / "audit.json", {**summary, "split_counts": manifest["split"].value_counts().to_dict()})
    save(out / "config.json", config)
    manifest.to_csv(out / "split.csv", index_label="capture_utc")
    views = list(config["modalities"])
    view_ids = np.array([views.index(c.split(":", 1)[0]) for c in frame.columns])
    conditions = masks(len(views))
    observed = np.column_stack([frame.iloc[:, view_ids == i].notna().any(axis=1) for i in range(len(views))])
    eligible = observed.all(axis=1)
    summary["excluded_from_paired_experiment_missing_entire_view"] = int((~eligible & (train | val | test)).sum())
    train, val, test = (part & eligible for part in (train, val, test))
    save(out / "audit.json", {**summary, "split_counts": manifest["split"].value_counts().to_dict(),
                              "paired_counts": {"train": int(train.sum()), "validation": int(val.sum()),
                                                "test": int(test.sum()), "event": int(event[test].sum())}})
    manifest.assign(paired_eligible=eligible).to_csv(out / "split.csv", index_label="capture_utc")
    fill = frame.loc[train].median().to_numpy()
    if not np.isfinite(fill).all():
        raise ValueError("At least one model feature is entirely absent in training")
    values = np.where(frame.isna(), fill, frame.to_numpy())
    center = values[train].mean(axis=0)
    scale = values[train].std(axis=0)
    scale[scale == 0] = 1
    x = np.clip((values - center) / scale, -8, 8)
    target = event[test]
    measurements, predictions = [], []
    export = None

    def measure(method, seed, name, fn):
        started = time.perf_counter()
        test_scores = fn(x[test])
        elapsed = (time.perf_counter() - started) * 1000 / test.sum()
        threshold = float(np.quantile(fn(x[val]), 0.99))
        alarms = test_scores > threshold
        measurements.append({
            "method": method, "seed": seed, "views": name, "ap": average_precision_score(target, test_scores),
            "auroc": roc_auc_score(target, test_scores), "event_recall": alarms[target].mean(),
            "outside_alert_rate": alarms[~target].mean(), "event_alerts": int(alarms[target].sum()),
            "outside_alerts": int(alarms[~target].sum()), "batch_ms_per_capture": elapsed, "threshold": threshold,
        })
        predictions.append(pd.DataFrame({"capture_utc": frame.index[test], "event": target, "method": method,
                                         "seed": seed, "views": name, "score": test_scores, "alert": alarms}))
        return threshold

    with threadpool_limits(limits=1):
        for mask in conditions:
            cols = mask[view_ids]
            name = "+".join(np.array(views)[mask])
            forest = IsolationForest(n_estimators=100, random_state=17).fit(x[train][:, cols])
            measure("constant", 17, name, lambda data: np.zeros(len(data)))
            measure("isolation_forest", 17, name, lambda data: -forest.score_samples(data[:, cols]))
        for seed in config["seeds"]:
            for method in ("standard", "dropout"):
                base = x[train]
                full = np.ones((len(base), len(views)), dtype=bool)
                used = full.copy()
                if method == "dropout":
                    rng = np.random.default_rng(seed)
                    change = rng.random(len(base)) < 0.70
                    used[change] = np.array(conditions[1:])[rng.integers(0, len(conditions) - 1, change.sum())]
                model = MLPRegressor(hidden_layer_sizes=(8,), activation="tanh", max_iter=1, random_state=seed,
                                     batch_size=128, learning_rate_init=0.003)
                inputs = np.concatenate((packed(base, full, view_ids), packed(base, used, view_ids)))
                targets = np.tile(base, (2, 1))
                for _ in range(60):
                    model.partial_fit(inputs, targets)
                thresholds = {}
                for mask in conditions:
                    cols = mask[view_ids]
                    name = "+".join(np.array(views)[mask])

                    def score(data):
                        reconstructed = model.predict(packed(data, np.tile(mask, (len(data), 1)), view_ids))
                        return np.mean((reconstructed[:, cols] - data[:, cols]) ** 2, axis=1)

                    thresholds[name] = measure(method, seed, name, score)
                if method == "dropout" and seed == config["seeds"][0]:
                    approved = []
                    for key, eligible in [("mesh-event", event & test), ("mesh-comparison", ~event & test)]:
                        idx = np.flatnonzero(eligible)[0]
                        approved.append({"id": key, "captured_at": frame.index[idx].isoformat(),
                                         "documented_event": bool(event[idx]), "scaled_values": x[idx].tolist()})
                    export = {
                        "name": "Mesh reconstruction monitor", "version": "1.0.0", "task": "anomaly_detection",
                        "dataset": config["dataset"], "source_doi": "10.7910/DVN/NKTFZM", "views": views,
                        "feature_names": list(frame.columns), "view_ids": view_ids.tolist(), "impute": fill.tolist(),
                        "center": center.tolist(), "scale": scale.tolist(), "clip": 8, "seed": seed,
                        "weights": [item.tolist() for item in model.coefs_],
                        "biases": [item.tolist() for item in model.intercepts_],
                        "thresholds": thresholds, "samples": approved,
                    }
    save(artifact, export)
    results = pd.DataFrame(measurements)
    results.to_csv(out / "metrics.csv", index=False)
    metrics = ["ap", "auroc", "event_recall", "outside_alert_rate", "batch_ms_per_capture"]
    results.groupby(["method", "views"], sort=False)[metrics].agg(["mean", "std"]).fillna(0).to_csv(out / "summary.csv")
    scores = pd.concat(predictions, ignore_index=True)
    scores.to_csv(out / "predictions.csv.gz", index=False, compression={"method": "gzip", "mtime": 0})
    errors = scores[(scores["method"] == "dropout") & (scores["seed"] == config["seeds"][0])]
    errors = errors[(errors["event"] & ~errors["alert"]) | (~errors["event"] & errors["alert"])]
    errors.sort_values("score", ascending=False).groupby(["views", "event"]).head(3).to_csv(
        out / "error_examples.csv", index=False)
    save(out / "engineering.json", {"artifact_bytes": artifact.stat().st_size, "numpy": np.__version__,
                                    "pandas": pd.__version__, "latency_unit": "batch ms/capture; one BLAS thread"})
    publish(out, artifact)
    plot(results, out)


def plot(results, out):
    from matplotlib import pyplot as plt

    order = results["views"].unique()
    fig, ax = plt.subplots(figsize=(10, 4), layout="constrained")
    for method, part in results.groupby("method"):
        stats = part.groupby("views")["ap"].agg(["mean", "std"]).reindex(order).fillna(0)
        ax.errorbar(range(len(order)), stats["mean"], yerr=stats["std"], label=method, marker="o", capsize=3)
    ax.set_xticks(range(len(order)), labels=order, rotation=25, ha="right")
    ax.set(ylabel="Event-window average precision", ylim=(0, 1.02), title="Same held-out captures, seven input masks")
    ax.legend()
    fig.savefig(out / "robustness.png", dpi=150)
    plt.close(fig)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--config", type=Path, default=Path("ml/configs/mesh.json"))
    parser.add_argument("--source", type=Path)
    parser.add_argument("--out", type=Path, default=Path("artifacts/mesh-study"))
    parser.add_argument("--artifact", type=Path, default=Path("artifacts/mesh-model.json"))
    args = parser.parse_args()
    config = json.loads(args.config.read_text(encoding="utf-8"))
    evaluate(config, args.source or Path(config["file"]), args.out, args.artifact)


if __name__ == "__main__":
    main()
