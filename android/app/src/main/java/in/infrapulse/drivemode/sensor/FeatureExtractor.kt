package in.infrapulse.drivemode.sensor

import kotlin.math.abs
import kotlin.math.sqrt

data class SensorSample(
    val timestampMs: Long,
    val ax: Float,
    val ay: Float,
    val az: Float,
    val gx: Float,
    val gy: Float,
    val gz: Float,
)

/**
 * Feature vector shared with training/train_sensor_baseline.py.
 * Order matters: the on-device model expects exactly these eight values.
 */
data class EventFeatures(
    val peakAccelMps2: Float,
    val accelStdMps2: Float,
    val rmsAccelMps2: Float,
    val peakGyroRads: Float,
    val gyroStdRads: Float,
    val durationMs: Float,
    val zeroCrossings: Float,
    val speedMps: Float,
) {
    fun asFloatArray(): FloatArray = floatArrayOf(
        peakAccelMps2,
        accelStdMps2,
        rmsAccelMps2,
        peakGyroRads,
        gyroStdRads,
        durationMs,
        zeroCrossings,
        speedMps,
    )
}

/**
 * Buffers raw sensor samples, removes gravity with a low-pass filter, and
 * extracts event windows when the filtered acceleration crosses a threshold.
 */
class FeatureExtractor(
    private val triggerThresholdMps2: Float = 2.5f,
    private val windowMs: Long = 1500L,
    private val preTriggerMs: Long = 750L,
) {
    private val gravity = FloatArray(3) { 0f }
    private var gravityInitialised = false
    private val buffer = ArrayDeque<SensorSample>()
    private var pendingTriggerMs: Long? = null
    private val bufferWindowMs = windowMs + 2000L

    /** Returns a feature window once one completes, otherwise null. */
    fun onSample(sample: SensorSample, speedMps: Float?, onEvent: (EventFeatures, Float) -> Unit) {
        val lowPassAlpha = 0.85f
        if (!gravityInitialised) {
            gravity[0] = sample.ax
            gravity[1] = sample.ay
            gravity[2] = sample.az
            gravityInitialised = true
        } else {
            gravity[0] = lowPassAlpha * gravity[0] + (1 - lowPassAlpha) * sample.ax
            gravity[1] = lowPassAlpha * gravity[1] + (1 - lowPassAlpha) * sample.ay
            gravity[2] = lowPassAlpha * gravity[2] + (1 - lowPassAlpha) * sample.az
        }

        buffer.addLast(sample)
        while (buffer.isNotEmpty() && sample.timestampMs - buffer.first().timestampMs > bufferWindowMs) {
            buffer.removeFirst()
        }

        val linearAccel = linearAccelMagnitude(sample)
        if (pendingTriggerMs == null && linearAccel > triggerThresholdMps2) {
            pendingTriggerMs = sample.timestampMs
        }

        val trigger = pendingTriggerMs ?: return
        if (sample.timestampMs - trigger < windowMs - preTriggerMs) return

        pendingTriggerMs = null
        val windowStart = trigger - preTriggerMs
        val window = buffer.filter { it.timestampMs in windowStart..(windowStart + windowMs) }
        if (window.size < 10) return

        val peak = window.maxOf { linearAccelMagnitude(it) }
        onEvent(extract(window, speedMps ?: 0f), peak)
    }

    private fun linearAccelMagnitude(sample: SensorSample): Float {
        val lx = sample.ax - gravity[0]
        val ly = sample.ay - gravity[1]
        val lz = sample.az - gravity[2]
        return sqrt(lx * lx + ly * ly + lz * lz)
    }

    private fun extract(window: List<SensorSample>, speedMps: Float): EventFeatures {
        val accel = window.map { linearAccelMagnitude(it) }
        val gyro = window.map { sqrt(it.gx * it.gx + it.gy * it.gy + it.gz * it.gz) }

        val peakAccel = accel.max()
        val meanAccel = accel.average().toFloat()
        val accelStd = sqrt(accel.sumOf { ((it - meanAccel) * (it - meanAccel)).toDouble() } / accel.size).toFloat()
        val rmsAccel = sqrt(accel.sumOf { (it * it).toDouble() } / accel.size).toFloat()

        val peakGyro = gyro.max()
        val meanGyro = gyro.average().toFloat()
        val gyroStd = sqrt(gyro.sumOf { ((it - meanGyro) * (it - meanGyro)).toDouble() } / gyro.size).toFloat()

        var zeroCrossings = 0
        for (index in 1 until accel.size) {
            val previous = accel[index - 1] - meanAccel
            val current = accel[index] - meanAccel
            if ((previous < 0 && current >= 0) || (previous > 0 && current <= 0)) zeroCrossings += 1
        }

        val durationMs = (window.last().timestampMs - window.first().timestampMs).toFloat()

        return EventFeatures(
            peakAccelMps2 = peakAccel,
            accelStdMps2 = accelStd,
            rmsAccelMps2 = rmsAccel,
            peakGyroRads = peakGyro,
            gyroStdRads = gyroStd,
            durationMs = durationMs,
            zeroCrossings = zeroCrossings.toFloat(),
            speedMps = speedMps,
        )
    }

    fun reset() {
        buffer.clear()
        pendingTriggerMs = null
        gravityInitialised = false
        gravity.fill(0f)
    }

    /** Coarse classifier for users who have not supplied a trained model. */
    fun looksLikeImpact(peak: Float): Boolean = abs(peak) >= triggerThresholdMps2
}
