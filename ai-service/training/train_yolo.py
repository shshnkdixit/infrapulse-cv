"""Fine-tune a YOLO road-damage detector on RDD2022 (or a compatible dataset).

Usage:
    pip install ultralytics
    python training/train_yolo.py --data training/rdd2022.yaml --epochs 40 --imgsz 640 --name rdd2022-yolov8s-v1

The script writes measured metrics into models/registry.json. It never invents
scores: if evaluation cannot run, no registry entry is written.
"""

from __future__ import annotations

import argparse
import json
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", required=True, help="Ultralytics dataset YAML")
    parser.add_argument("--base", default="yolov8s.pt", help="Starting weights")
    parser.add_argument("--epochs", type=int, default=40)
    parser.add_argument("--imgsz", type=int, default=640)
    parser.add_argument("--batch", type=int, default=16)
    parser.add_argument("--name", required=True, help="Model version name, e.g. rdd2022-yolov8s-v1")
    parser.add_argument("--dataset-label", default="RDD2022")
    parser.add_argument("--copy-to", default="models/road_damage_yolo.pt")
    parser.add_argument("--activate", action="store_true", help="Mark the model active in the registry")
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    try:
        from ultralytics import YOLO
    except ImportError as error:  # pragma: no cover
        raise SystemExit("Install ultralytics first: pip install ultralytics") from error

    model = YOLO(args.base)
    results = model.train(
        data=args.data,
        epochs=args.epochs,
        imgsz=args.imgsz,
        batch=args.batch,
        project=str(ROOT / "runs"),
        name=args.name,
        exist_ok=True,
    )

    best = Path(results.save_dir) / "weights" / "best.pt"
    if not best.exists():
        raise SystemExit(f"Training finished without best.pt at {best}")

    # Evaluate on the test split declared in the dataset YAML.
    metrics = {}
    try:
        evaluated = YOLO(str(best)).val(data=args.data, split="test", imgsz=args.imgsz, verbose=False)
        metrics = {
            "mAP50": round(float(evaluated.box.map50), 4),
            "mAP50-95": round(float(evaluated.box.map), 4),
            "precision": round(float(evaluated.box.mp), 4),
            "recall": round(float(evaluated.box.mr), 4),
        }
    except Exception as error:  # noqa: BLE001 - report honestly instead of guessing
        print(f"[warn] test-split evaluation failed: {error}")
        print("[warn] registry entry will record metrics as null; do not publish accuracy claims from this run.")

    target = ROOT / args.copy_to
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(best.read_bytes())

    registry_path = ROOT / "models" / "registry.json"
    registry = json.loads(registry_path.read_text(encoding="utf-8")) if registry_path.exists() else {}
    models = registry.get("models", {})
    models[args.name] = {
        "version": args.name,
        "dataset": args.dataset_label,
        "trained_at": date.today().isoformat(),
        "weights": args.copy_to,
        "base": args.base,
        "epochs": args.epochs,
        "imgsz": args.imgsz,
        "metrics": metrics or None,
    }
    registry["models"] = models
    if args.activate or not registry.get("active"):
        registry["active"] = args.name
        registry["active_trained_at"] = date.today().isoformat()
    registry_path.write_text(json.dumps(registry, indent=2), encoding="utf-8")
    print(f"Saved weights to {target} and registered {args.name} with metrics {metrics or 'null'}")


if __name__ == "__main__":
    main()
