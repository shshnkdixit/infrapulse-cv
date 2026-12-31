package in.infrapulse.drivemode.data

import android.content.Context
import androidx.room.Dao
import androidx.room.Database
import androidx.room.Entity
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.Room
import androidx.room.RoomDatabase

/**
 * Local, offline-first copy of Drive Mode data. Only the minimum needed for
 * sync and user-visible status is stored; raw sensor streams are never kept.
 */
@Entity(tableName = "sensor_events")
data class SensorEventEntity(
    @PrimaryKey val clientEventId: String,
    val detectedAtMs: Long,
    val latitude: Double,
    val longitude: Double,
    val gpsAccuracyM: Float?,
    val speedMps: Float?,
    val classification: String,
    val confidence: Float,
    val severity: String?,
    val peakAccelMps2: Float,
    val peakGyroRads: Float,
    val featuresJson: String,
    val modelVersion: String?,
    val synced: Boolean = false,
    val serverStatus: String? = null,
    val serverReason: String? = null,
)

@Entity(tableName = "sensor_sessions")
data class SensorSessionEntity(
    @PrimaryKey val clientSessionId: String,
    val startedAtMs: Long,
    val endedAtMs: Long? = null,
    val status: String = "active",
)

@Dao
interface SensorDao {
    @Insert(onConflict = OnConflictStrategy.IGNORE)
    suspend fun insertEvent(event: SensorEventEntity)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertSession(session: SensorSessionEntity)

    @Query("SELECT * FROM sensor_events WHERE synced = 0 ORDER BY detectedAtMs ASC LIMIT 200")
    suspend fun pendingEvents(): List<SensorEventEntity>

    @Query("UPDATE sensor_events SET synced = 1, serverStatus = :status, serverReason = :reason WHERE clientEventId = :clientEventId")
    suspend fun markSynced(clientEventId: String, status: String, reason: String?)

    @Query("SELECT * FROM sensor_events WHERE synced = 0")
    suspend fun countPending(): List<SensorEventEntity>

    @Query("SELECT * FROM sensor_sessions WHERE status = 'active' ORDER BY startedAtMs DESC LIMIT 1")
    suspend fun activeSession(): SensorSessionEntity?

    @Query("SELECT * FROM sensor_sessions WHERE status != 'active' AND startedAtMs > :since ORDER BY startedAtMs DESC LIMIT 10")
    suspend fun recentClosedSessions(since: Long): List<SensorSessionEntity>

    @Query("UPDATE sensor_sessions SET status = :status, endedAtMs = :endedAtMs WHERE clientSessionId = :clientSessionId")
    suspend fun closeSession(clientSessionId: String, status: String, endedAtMs: Long)

    @Query("UPDATE sensor_sessions SET status = 'aborted', endedAtMs = :now WHERE status = 'active'")
    suspend fun closeAllStale(now: Long)

    @Query("DELETE FROM sensor_events WHERE synced = 1 AND detectedAtMs < :cutoff")
    suspend fun pruneSyncedBefore(cutoff: Long)
}

@Database(entities = [SensorEventEntity::class, SensorSessionEntity::class], version = 1, exportSchema = false)
abstract class AppDatabase : RoomDatabase() {
    abstract fun sensorDao(): SensorDao

    companion object {
        @Volatile
        private var instance: AppDatabase? = null

        fun get(context: Context): AppDatabase =
            instance ?: synchronized(this) {
                instance ?: Room.databaseBuilder(
                    context.applicationContext,
                    AppDatabase::class.java,
                    "infrapulse-drive-mode.db",
                ).fallbackToDestructiveMigration().build().also { instance = it }
            }
    }
}
