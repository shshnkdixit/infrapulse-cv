"""Train and evaluate a baseline classifier for Drive Mode sensor events.

Expected CSV columns (one row per candidate event window):
    label, session_id, peak_accel_mps2, accel_std_mps2, rms_accel_mps2,
    peak_gyro_rads, gyro_std_rads, duration_ms, zero_crossings, speed_mps

label is one of: normal, pothole, speed_breaker, rough_road, unknown

Usage:
    pip install scikit-learn pandas joblib
    python training/train_sensor_baseline.py --csv data/sensor_events.csv --out models/sensor_baseline.joblib

The split is grouped by session_id so windows from the same drive never appear
in both train and test, which would leak the answer. Metrics printed here are
the only ones that should be quoted.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

FEATURES = [
    "peak_accel_mps2",
    "accel_std_mps2",
    "rms_accel_mps2",
    "peak_gyro_rads",
    "gyro_std_rads",
    "duration_ms",
    "zero_crossings",
    "speed_mps",
]
LABELS = ["normal", "pothole", "speed_breaker", "rough_road", "unknown"]


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--csv", required=True)
    parser.add_argument("--out", default="models/sensor_baseline.joblib")
    parser.add_argument("--report", default="models/sensor_baseline_report.json")
    parser.add_argument("--model", choices=["random_forest", "xgboost"], default="random_forest")
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    try:
        import joblib
        import pandas as pd
        from sklearn.ensemble import RandomForestClassifier
        from sklearn.metrics import classification_report, confusion_matrix
        from sklearn.model_selection import GroupShuffleSplit
    except ImportError as error:  # pragma: no cover
        raise SystemExit(f"Missing dependency: {error}. Run: pip install scikit-learn pandas joblib") from error

    frame = pd.read_csv(args.csv)
    missing = [c for c in ["label", "session_id", *FEATURES] if c not in frame.columns]
    if missing:
        raise SystemExit(f"CSV is missing columns: {missing}")
    if frame["label"].nunique() < 2:
        raise SystemExit("Need at least two labelled classes to train.")

    frame = frame.fillna({column: 0 for column in FEATURES})
    X = frame[FEATURES]
    y = frame["label"]
    groups = frame["session_id"]

    splitter = GroupShuffleSplit(n_splits=1, test_size=0.25, random_state=42)
    train_idx, test_idx = next(splitter.split(X, y, groups))

    if args.model == "xgboost":
        from xgboost import XGBClassifier

        estimator = XGBClassifier(
            n_estimators=300, max_depth=5, learning_rate=0.05, subsample=0.9, eval_metric="mlogloss"
        )
    else:
        estimator = RandomForestClassifier(n_estimators=300, max_depth=12, random_state=42, n_jobs=-1)

    estimator.fit(X.iloc[train_idx], y.iloc[train_idx])
    predictions = estimator.predict(X.iloc[test_idx])
    report = classification_report(y.iloc[test_idx], predictions, output_dict=True, zero_division=0)
    matrix = confusion_matrix(y.iloc[test_idx], predictions, labels=LABELS).tolist()

    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump({"model": estimator, "features": FEATURES, "labels": LABELS}, out_path)

    summary = {
        "model": args.model,
        "features": FEATURES,
        "labels": LABELS,
        "rows": int(len(frame)),
        "train_rows": int(len(train_idx)),
        "test_rows": int(len(test_idx)),
        "accuracy": round(float(report["accuracy"]), 4),
        "macro_f1": round(float(report["macro avg"]["f1-score"]), 4),
        "per_class": {label: report.get(label) for label in LABELS},
        "confusion_matrix": matrix,
        "note": "Grouped split by session_id. Replace with TensorFlow Lite export before on-device use.",
    }
    Path(args.report).write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print(json.dumps({k: summary[k] for k in ("accuracy", "macro_f1", "train_rows", "test_rows")}, indent=2))
    print(f"Saved model to {out_path} and report to {args.report}")


if __name__ == "__main__":
    main()
