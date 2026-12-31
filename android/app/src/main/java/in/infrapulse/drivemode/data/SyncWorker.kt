package in.infrapulse.drivemode.data

import android.content.Context
import android.util.Log
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import in.infrapulse.drivemode.BuildConfig
import java.util.concurrent.TimeUnit

/**
 * Uploads queued sensor events. Retries safely: the server dedupes on
 * (device_id, client_event_id), so repeated deliveries never duplicate rows.
 */
class SyncWorker(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {
    override suspend fun doWork(): Result {
        val sessionStore = SessionStore(applicationContext)
        val token = sessionStore.validAccessToken() ?: return Result.failure()
        val dao = AppDatabase.get(applicationContext).sensorDao()
        val api = InfraPulseApi()

        val pending = dao.pendingEvents()
        if (pending.isEmpty()) return Result.success()

        return try {
            val session = dao.activeSession() ?: dao.recentClosedSessions(System.currentTimeMillis() - 6 * 3600_000L).firstOrNull()
            val outcome = api.upload(
                accessToken = token,
                deviceId = sessionStore.deviceId,
                appVersion = BuildConfig.VERSION_NAME,
                session = session,
                events = pending,
            )
            for (event in pending) {
                val result = outcome.results[event.clientEventId]
                val rejection = outcome.rejected[event.clientEventId]
                when {
                    result != null -> dao.markSynced(event.clientEventId, result.first, result.second)
                    rejection != null -> dao.markSynced(event.clientEventId, "rejected", rejection)
                    // Not in results and not rejected: the server already stored
                    // this client_event_id on an earlier sync.
                    else -> dao.markSynced(event.clientEventId, "duplicate", "Already stored on an earlier sync")
                }
            }
            dao.pruneSyncedBefore(System.currentTimeMillis() - 30L * 24 * 3600 * 1000)
            Result.success()
        } catch (error: Exception) {
            Log.w(TAG, "Sensor sync failed: ${error.message}")
            Result.retry()
        }
    }

    companion object {
        private const val TAG = "InfraPulseSync"
        private const val ONE_SHOT = "infrapulse-sync-now"
        private const val PERIODIC = "infrapulse-sync-periodic"

        fun enqueueNow(context: Context) {
            val request = OneTimeWorkRequestBuilder<SyncWorker>()
                .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
                .build()
            WorkManager.getInstance(context).enqueueUniqueWork(ONE_SHOT, ExistingWorkPolicy.KEEP, request)
        }

        fun schedulePeriodic(context: Context) {
            val request = PeriodicWorkRequestBuilder<SyncWorker>(30, TimeUnit.MINUTES)
                .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
                .build()
            WorkManager.getInstance(context).enqueueUniquePeriodicWork(PERIODIC, ExistingPeriodicWorkPolicy.KEEP, request)
        }
    }
}
