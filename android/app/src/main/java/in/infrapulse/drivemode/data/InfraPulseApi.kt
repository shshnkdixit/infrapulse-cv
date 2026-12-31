package in.infrapulse.drivemode.data

import android.os.Build
import in.infrapulse.drivemode.BuildConfig
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.TimeUnit

data class SyncOutcome(
    val inserted: Int,
    val duplicates: Int,
    val results: Map<String, Pair<String, String?>>,
    val rejected: Map<String, String>,
)

/**
 * Thin client for InfraPulse's sensor ingestion endpoint.
 * Server enforces auth, validation, dedupe and the verification pipeline.
 */
class InfraPulseApi {
    private val http = OkHttpClient.Builder()
        .connectTimeout(20, TimeUnit.SECONDS)
        .writeTimeout(30, TimeUnit.SECONDS)
        .readTimeout(30, TimeUnit.SECONDS)
        .build()

    fun upload(
        accessToken: String,
        deviceId: String,
        appVersion: String,
        session: SensorSessionEntity?,
        events: List<SensorEventEntity>,
    ): SyncOutcome {
        val device = JSONObject()
            .put("device_id", deviceId)
            .put("platform", "android")
            .put("app_version", appVersion)
            .put("device_model", "${Build.MANUFACTURER} ${Build.MODEL}")

        val payload = JSONObject()
            .put("device", device)
            .put("consent", true)

        if (session != null) {
            payload.put(
                "session",
                JSONObject()
                    .put("client_session_id", session.clientSessionId)
                    .put("started_at", iso8601(session.startedAtMs))
                    .put("ended_at", session.endedAtMs?.let { iso8601(it) })
                    .put("status", session.status),
            )
        }

        val eventArray = JSONArray()
        for (event in events) {
            val item = JSONObject()
                .put("client_event_id", event.clientEventId)
                .put("detected_at", iso8601(event.detectedAtMs))
                .put("latitude", event.latitude)
                .put("longitude", event.longitude)
                .put("classification", event.classification)
                .put("confidence", event.confidence.toDouble())
                .put("peak_accel_mps2", event.peakAccelMps2.toDouble())
                .put("peak_gyro_rads", event.peakGyroRads.toDouble())
                .put("model_version", event.modelVersion)
            event.gpsAccuracyM?.let { item.put("gps_accuracy_m", it.toDouble()) }
            event.speedMps?.let { item.put("speed_mps", it.toDouble()) }
            event.severity?.let { item.put("severity", it) }
            runCatching { item.put("features", JSONObject(event.featuresJson)) }
            eventArray.put(item)
        }
        payload.put("events", eventArray)

        val request = Request.Builder()
            .url("${BuildConfig.API_BASE_URL.trimEnd('/')}/api/sensor/events")
            .addHeader("Authorization", "Bearer $accessToken")
            .addHeader("Content-Type", "application/json")
            .post(payload.toString().toRequestBody("application/json".toMediaType()))
            .build()

        http.newCall(request).execute().use { response ->
            val text = response.body?.string().orEmpty()
            if (!response.isSuccessful) {
                throw IllegalStateException("Upload failed with HTTP ${response.code}")
            }
            val json = JSONObject(text)
            val results = mutableMapOf<String, Pair<String, String?>>()
            val array = json.optJSONArray("results") ?: JSONArray()
            for (index in 0 until array.length()) {
                val item = array.getJSONObject(index)
                results[item.getString("client_event_id")] =
                    item.optString("verification_status") to item.optString("verification_reason").ifBlank { null }
            }
            // Events the server rejected outright are recorded so they are not retried forever.
            val rejected = mutableMapOf<String, String>()
            val rejectedArray = json.optJSONArray("rejected") ?: JSONArray()
            for (index in 0 until rejectedArray.length()) {
                val item = rejectedArray.getJSONObject(index)
                val id = item.optString("client_event_id")
                if (id.isNotBlank()) {
                    rejected[id] = item.optString("reason").ifBlank { "rejected" }
                }
            }
            // Duplicates were already stored by an earlier request; treat them as synced.
            val duplicates = json.optInt("duplicates", 0)
            return SyncOutcome(
                inserted = json.optInt("inserted", 0),
                duplicates = duplicates,
                results = results,
                rejected = rejected,
            )
        }
    }

    private fun iso8601(epochMs: Long): String =
        java.text.SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", java.util.Locale.US)
            .apply { timeZone = java.util.TimeZone.getTimeZone("UTC") }
            .format(java.util.Date(epochMs))
}
