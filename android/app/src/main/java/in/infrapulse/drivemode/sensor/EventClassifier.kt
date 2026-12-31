package in.infrapulse.drivemode.sensor

import android.content.Context
import android.util.Log
import org.tensorflow.lite.Interpreter
import java.io.FileInputStream
import java.nio.MappedByteBuffer
import java.nio.channels.FileChannel
import kotlin.math.max

enum class EventClass(val wireName: String) {
    NORMAL("normal"),
    POTHOLE("pothole"),
    SPEED_BREAKER("speed_breaker"),
    ROUGH_ROAD("rough_road"),
    UNKNOWN("unknown"),
}

data class Classification(
    val eventClass: EventClass,
    val confidence: Float,
    val modelVersion: String,
)

/**
 * On-device classifier backed by a TensorFlow Lite model trained with
 * training/train_sensor_baseline.py. No model asset means no classification:
 * detection returns null and Drive Mode stores nothing rather than guessing.
 */
class EventClassifier(private val context: Context) {
    private var interpreter: Interpreter? = null
    private var labels: List<String> = emptyList()
    private var version: String = "sensor-baseline-untrained"
    private var loadAttempted = false

    val isReady: Boolean
        get() {
            ensureLoaded()
            return interpreter != null
        }

    private fun ensureLoaded() {
        if (loadAttempted) return
        loadAttempted = true
        try {
            labels = context.assets.open(LABELS_ASSET).bufferedReader().readLines()
                .map { it.trim() }.filter { it.isNotEmpty() }
            interpreter = Interpreter(loadModelFile(MODEL_ASSET), Interpreter.Options().setNumThreads(2))
            version = "sensor-tflite-v1"
        } catch (error: Exception) {
            Log.w(TAG, "No sensor model asset loaded (${error.message}); Drive Mode will not emit events.")
            interpreter = null
        }
    }

    /** Returns null when no trained model is available or the input is rejected. */
    fun classify(features: EventFeatures): Classification? {
        ensureLoaded()
        val model = interpreter ?: return null
        if (labels.isEmpty()) return null

        val input = arrayOf(features.asFloatArray())
        val output = Array(1) { FloatArray(labels.size) }
        return try {
            model.run(input, output)
            val scores = output[0]
            var bestIndex = 0
            for (index in 1 until scores.size) {
                if (scores[index] > scores[bestIndex]) bestIndex = index
            }
            val confidence = scores[bestIndex]
            val label = labels.getOrNull(bestIndex) ?: return null
            val eventClass = when (label) {
                "pothole" -> EventClass.POTHOLE
                "speed_breaker" -> EventClass.SPEED_BREAKER
                "rough_road" -> EventClass.ROUGH_ROAD
                "normal" -> EventClass.NORMAL
                else -> EventClass.UNKNOWN
            }
            if (confidence < MIN_CONFIDENCE) {
                Classification(EventClass.UNKNOWN, confidence, version)
            } else {
                Classification(eventClass, confidence, version)
            }
        } catch (error: Exception) {
            Log.w(TAG, "Classification failed: ${error.message}")
            null
        }
    }

    fun estimateSeverity(peakAccel: Float): String = when {
        peakAccel >= 18f -> "critical"
        peakAccel >= 12f -> "high"
        peakAccel >= 7f -> "medium"
        else -> "low"
    }

    private fun loadModelFile(asset: String): MappedByteBuffer {
        val descriptor = context.assets.openFd(asset)
        FileInputStream(descriptor.fileDescriptor).use { stream ->
            val channel = stream.channel
            return channel.map(
                FileChannel.MapMode.READ_ONLY,
                descriptor.startOffset,
                descriptor.declaredLength,
            )
        }
    }

    fun close() {
        interpreter?.close()
        interpreter = null
    }

    companion object {
        private const val TAG = "InfraPulseClassifier"
        private const val MODEL_ASSET = "sensor_classifier.tflite"
        private const val LABELS_ASSET = "sensor_labels.txt"
        private const val MIN_CONFIDENCE = 0.55f

        const val REQUIRED_FEATURES = 8
        val minimumConfidence: Float = MIN_CONFIDENCE
        fun higher(a: Float, b: Float): Float = max(a, b)
    }
}
