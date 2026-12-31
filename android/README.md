# InfraPulse Drive Mode — native Android app

Kotlin app that watches the road using the phone's accelerometer, gyroscope and GPS while the user drives. It is a native Android component because reliable background sensor monitoring is not possible from a web page.

## What is implemented

- **Drive Mode foreground service** (`DriveModeService.kt`): accelerometer + gyroscope at `SENSOR_DELAY_GAME` (~50 Hz), location every 2 s / 5 m, persistent notification with a Stop action.
- **Signal processing** (`sensor/FeatureExtractor.kt`): gravity removed with a low-pass filter, 1.5 s impact window around threshold crossings (`|linear accel| > 2.5 m/s²`), eight features matching the training script.
- **On-device classification** (`sensor/EventClassifier.kt`): TensorFlow Lite model from `assets/sensor_classifier.tflite`. **No model asset → no events** (never random/fake detections).
- **Offline storage** (Room): events and sessions are queued locally; raw sensor streams are never stored.
- **Background sync** (`data/SyncWorker.kt`): WorkManager one-shot + 30-minute periodic upload to `POST /api/sensor/events`, authenticated with the signed-in user's Supabase access token. Idempotent via `(device_id, client_event_id)`; synced events are pruned after 30 days.
- **Consent & privacy controls** (`MainActivity.kt`): explicit consent checkbox, location permission, pause/start/stop, battery guidance, calibration/placement notes, sign out.
- **Dedupe**: an emitted event within 30 s and 15 m of the previous one is skipped on device; the server dedupes again.

## What is *not* included / requires work

- **No trained model is bundled.** You must train and convert one (below).
- **Not compiled in this repository's CI** — see "Build" for requirements.
- **Vehicle speed** comes from GPS `Location.hasSpeed()`. If the vehicle has no GPS fix, events are dropped rather than emitted without a location.
- **Push notifications** are not implemented on the device; the app syncs on a 30-minute cadence and on-demand.
- Only email + password sign-in is supported (Supabase REST `/auth/v1/token`). No OAuth, no Play Services dependency.

## Build

Requirements: JDK 17, Android SDK 35, Gradle 8.9+ (or Android Studio Ladybug or newer).

```bash
cd android
# point the app at your deployment and Supabase project
cat >> gradle.properties <<'EOF'
INFRAPULSE_API_BASE_URL=https://your-deployment.vercel.app
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_ANON_KEY=<public anon key>
EOF

gradle wrapper            # once, if you have a local Gradle
./gradlew :app:assembleDebug
```

The APK is written to `app/build/outputs/apk/debug/app-debug.apk`.

Install and use:

1. Open the app, sign in with an InfraPulse account.
2. Tick the consent box and grant location (and notification) permissions.
3. Mount the phone flat; press **Start Drive Mode** and drive.
4. Events sync automatically when online. The admin **Sensors & AI** page shows each event's verification outcome.

## Turning the baseline into a TFLite asset

1. Collect labelled sensor windows and train:
   ```bash
   cd ai-service
   pip install scikit-learn pandas joblib
   python training/train_sensor_baseline.py --csv data/sensor_events.csv
   ```
   This writes `models/sensor_baseline.joblib` and a metrics report grouped by drive session.
2. Export the Random Forest (or a small Keras MLP trained on the same features) to TFLite. The model input must be `float32[1][8]` in the feature order listed in `app/src/main/assets/README.md`, and the output `float32[1][5]` probabilities.
3. Copy the model to `app/src/main/assets/sensor_classifier.tflite` and create `sensor_labels.txt` with one label per line (`normal`, `pothole`, `speed_breaker`, `rough_road`, `unknown`).
4. Rebuild. `MainActivity` shows "Sensor model loaded" when the asset is picked up.

If feature normalisation is applied during training, apply the same normalisation inside `EventClassifier` before running the interpreter — otherwise predictions will be meaningless.

## Privacy and retention

- Only event summaries (time, location, class, confidence, peak values, 8 features, model version) leave the device.
- Local events marked synced are deleted after 30 days.
- Consent can be withdrawn at any time by unticking the box (stops new sessions; existing queued events still sync unless the account is disabled).
- Server-side retention: events remain in `sensor_events` for analytics; delete rows by device/user if a user requests erasure.
