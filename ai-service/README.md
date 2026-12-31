# InfraPulse AI Service

FastAPI service that runs road-damage detection (YOLO) and returns advisory image-forensic signals. The Next.js app calls it from `lib/ai/service.ts` when `AI_SERVICE_URL` is set.

## Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` | Liveness + whether trained weights are loaded |
| GET | `/model` | Active model version, dataset, measured metrics, class map |
| POST | `/predict` | Multipart `image`, optional `conf`, `file_name` → detections, bboxes, heuristic severity, image signals |

`POST /predict` returns **503 `model_not_loaded`** until `MODEL_WEIGHTS` points at trained weights. It never returns fabricated detections. Severity comes from a documented bounding-box area heuristic and is reported as `severity_model: "heuristic"`.

## Honest limitations

- **No model weights are bundled.** You must train or supply a detector.
- **Severity is a geometric heuristic**, not a trained classifier.
- **Severity/accuracy claims** must come from evaluation on a documented test split. Don't quote numbers that aren't in `models/registry.json`.
- **Authenticity signals are advisory** (EXIF presence, software tags, screenshot heuristics, blur/edge statistics). Missing EXIF is common for web and gallery images. Nothing here proves or disproves authenticity, and the platform never auto-rejects a complaint solely on these signals.

## Run locally

```bash
cd ai-service
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
# serving a trained model requires the heavy inference deps
pip install ultralytics
uvicorn app.main:app --reload --port 8000
```

Without `MODEL_WEIGHTS` the service runs and `/health` reports `degraded`, which is expected until a model is trained.

## Environment

| Variable | Default | Notes |
| --- | --- | --- |
| `MODEL_WEIGHTS` | empty | Path to YOLO weights (`.pt`) |
| `MODEL_REGISTRY` | `models/registry.json` | Version/metrics registry |
| `DEFAULT_CONF_THRESHOLD` | `0.35` | Detection confidence floor |
| `AI_SERVICE_TOKEN` | empty | Optional shared secret. When set, `/predict` and `/model` require `Authorization: Bearer <token>` (401 otherwise); `/health` stays open for platform liveness probes. Set the same value as `AI_SERVICE_TOKEN` in the Next.js project. |

In the Next.js app set `AI_SERVICE_URL` (e.g. `http://localhost:8000`) to enable the service.

## Training a detector

1. Download RDD2022 from the official source and review its licence.
2. Convert the India subset to YOLO format and point `training/rdd2022.yaml` at it.
3. Train and evaluate:

```bash
pip install ultralytics
python training/train_yolo.py --data training/rdd2022.yaml --epochs 40 --name rdd2022-yolov8s-v1 --activate
```

The script copies `best.pt` to `models/road_damage_yolo.pt` and writes the measured test-split metrics into `models/registry.json`.

## Training the Drive Mode sensor baseline

```bash
pip install scikit-learn pandas joblib
python training/train_sensor_baseline.py --csv data/sensor_events.csv
```

Outputs `models/sensor_baseline.joblib` (features + Random Forest) and a JSON report with grouped-by-session metrics. Converting to TFLite for on-device inference is a manual step; until then the Android app records events as `unknown` when no model asset is present.

## Deploy

```bash
docker build -t infrapulse-ai .
docker run -p 8000:8000 -v "$PWD/models:/srv/models" infrapulse-ai
```

Mount the `models/` folder so registry and weights survive image rebuilds. Deploy on any container host (Cloud Run, Fly.io, Railway, a GPU VM) and set `AI_SERVICE_URL` in the Vercel project.
