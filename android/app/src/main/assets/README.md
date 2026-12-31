Place the trained Drive Mode sensor model here before building:

- `sensor_classifier.tflite` — TensorFlow Lite model whose input is a `float32[1][8]` feature vector in the
  exact order produced by `FeatureExtractor.EventFeatures.asFloatArray()`:
  `peak_accel_mps2, accel_std_mps2, rms_accel_mps2, peak_gyro_rads, gyro_std_rads, duration_ms, zero_crossings, speed_mps`
- `sensor_labels.txt` — one label per output index, in order: `normal`, `pothole`, `speed_breaker`, `rough_road`, `unknown`

Train the baseline with `ai-service/training/train_sensor_baseline.py`, then convert it to TFLite
(see `android/README.md` → "Turning the baseline into a TFLite asset").

If these files are absent the app still builds and runs, but Drive Mode classifies nothing and creates no events.
That is intentional: the app never invents detections.
