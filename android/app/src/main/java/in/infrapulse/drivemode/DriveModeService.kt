package in.infrapulse.drivemode

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.os.Build
import android.os.Bundle
import android.os.IBinder
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import in.infrapulse.drivemode.data.AppDatabase
import in.infrapulse.drivemode.data.SensorEventEntity
import in.infrapulse.drivemode.data.SensorSessionEntity
import in.infrapulse.drivemode.data.SessionStore
import in.infrapulse.drivemode.data.SyncWorker
import in.infrapulse.drivemode.sensor.Classification
import in.infrapulse.drivemode.sensor.EventClass
import in.infrapulse.drivemode.sensor.EventClassifier
import in.infrapulse.drivemode.sensor.FeatureExtractor
import in.infrapulse.drivemode.sensor.SensorSample
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.util.UUID

/**
 * Foreground Drive Mode service.
 *
 * Collects accelerometer, gyroscope and location while the user drives,
 * extracts impact windows, classifies them on-device and queues events in
 * Room for batched upload. No raw sensor stream is stored or transmitted.
 * Without a trained sensor model asset, no events are emitted.
 */
class DriveModeService : Service(), SensorEventListener, LocationListener {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private lateinit var sensorManager: SensorManager
    private lateinit var locationManager: LocationManager
    private lateinit var classifier: EventClassifier
    private lateinit var dao: in.infrapulse.drivemode.data.SensorDao
    private val extractor = FeatureExtractor()

    private var accelSample: SensorSample? = null
    private var gyroSample: SensorSample? = null
    private var latestLocation: Location? = null

    private var sessionId: String? = null
    private var running = false
    private var paused = false
    private var eventsThisSession = 0

    private var lastEventAtMs = 0L
    private var lastEventLat = 0.0
    private var lastEventLng = 0.0

    override fun onCreate() {
        super.onCreate()
        sensorManager = getSystemService(Context.SENSOR_SERVICE) as SensorManager
        locationManager = getSystemService(Context.LOCATION_SERVICE) as LocationManager
        classifier = EventClassifier(applicationContext)
        dao = AppDatabase.get(applicationContext).sensorDao()
        createNotificationChannel()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        // A service started with startForegroundService() must call
        // startForeground() within a few seconds on Android 12+, even when the
        // request is going to be refused or is only a pause/stop command.
        ensureForeground()
        when (intent?.action) {
            ACTION_START -> startDriveMode()
            ACTION_PAUSE -> pauseDriveMode()
            ACTION_STOP -> stopDriveMode()
        }
        return START_NOT_STICKY
    }

    private var inForeground = false

    private fun ensureForeground() {
        if (inForeground) return
        val notification = buildNotification("Drive Mode", "Checking Drive Mode requirements…")
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION)
        } else {
            startForeground(NOTIFICATION_ID, notification)
        }
        inForeground = true
    }

    private fun startDriveMode() {
        val sessionStore = SessionStore(applicationContext)
        if (!sessionStore.consentGranted) {
            Log.w(TAG, "Start refused: user consent not granted")
            broadcastState("Consent is required before Drive Mode can start.")
            stopSelf()
            return
        }
        if (!hasLocationPermission()) {
            Log.w(TAG, "Start refused: location permission missing")
            broadcastState("Location permission is required for Drive Mode.")
            stopSelf()
            return
        }

        ensureForeground()
        updateNotification("Drive Mode is monitoring the road", "Events are classified on-device; you can stop at any time.")

        if (running) return
        running = true
        paused = false
        eventsThisSession = 0
        extractor.reset()

        val newSessionId = UUID.randomUUID().toString()
        sessionId = newSessionId
        scope.launch {
            dao.closeAllStale(System.currentTimeMillis())
            dao.upsertSession(SensorSessionEntity(clientSessionId = newSessionId, startedAtMs = System.currentTimeMillis(), status = "active"))
        }

        SyncWorker.schedulePeriodic(applicationContext)
        broadcastState(if (classifier.isReady) "Driving — monitoring" else "Driving — sensor model asset missing; no events will be created")

        val acceleration = sensorManager.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)
        val gyroscope = sensorManager.getDefaultSensor(Sensor.TYPE_GYROSCOPE)
        sensorManager.registerListener(this, acceleration, SensorManager.SENSOR_DELAY_GAME)
        sensorManager.registerListener(this, gyroscope, SensorManager.SENSOR_DELAY_GAME)
        requestLocation()
    }

    private fun requestLocation() {
        if (!hasLocationPermission()) return
        for (provider in listOf(LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER)) {
            if (locationManager.isProviderEnabled(provider)) {
                runCatching {
                    locationManager.requestLocationUpdates(provider, 2000L, 5f, this)
                }
                val last = runCatching { locationManager.getLastKnownLocation(provider) }.getOrNull()
                if (last != null && latestLocation == null) latestLocation = last
            }
        }
    }

    private fun pauseDriveMode() {
        if (!running || paused) return
        paused = true
        sensorManager.unregisterListener(this)
        latestLocation = null
        broadcastState("Paused — sensors off")
        updateNotification("Drive Mode paused", "Monitoring is paused. Resume or stop from the app.")
    }

    private fun stopDriveMode() {
        if (!running) {
            stopForeground(STOP_FOREGROUND_REMOVE)
            inForeground = false
            stopSelf()
            return
        }
        running = false
        paused = false
        sensorManager.unregisterListener(this)
        locationManager.removeUpdates(this)
        val currentSession = sessionId
        scope.launch {
            if (currentSession != null) {
                dao.closeSession(currentSession, "completed", System.currentTimeMillis())
            }
            SyncWorker.enqueueNow(applicationContext)
        }
        broadcastState("Stopped — queued events will sync when online")
        stopForeground(STOP_FOREGROUND_REMOVE)
        inForeground = false
        stopSelf()
    }

    // ---------------------------------------------------------------- sensors
    override fun onSensorChanged(event: SensorEvent) {
        if (!running || paused) return
        val now = System.currentTimeMillis()
        if (event.sensor.type == Sensor.TYPE_ACCELEROMETER) {
            accelSample = SensorSample(now, event.values[0], event.values[1], event.values[2], 0f, 0f, 0f)
        } else if (event.sensor.type == Sensor.TYPE_GYROSCOPE) {
            gyroSample = SensorSample(now, 0f, 0f, 0f, event.values[0], event.values[1], event.values[2])
        }

        val accel = accelSample ?: return
        val gyro = gyroSample ?: return
        if (now - gyro.timestampMs > 100) return

        val combined = SensorSample(now, accel.ax, accel.ay, accel.az, gyro.gx, gyro.gy, gyro.gz)
        val speed = latestLocation?.takeIf { it.hasSpeed() }?.speed
        extractor.onSample(combined, speed) { features, _ -> handleEvent(features) }
    }

    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit

    override fun onLocationChanged(location: Location) {
        latestLocation = location
    }

    @Deprecated("Deprecated in API 29")
    override fun onStatusChanged(provider: String?, status: Int, extras: Bundle?) = Unit

    override fun onProviderEnabled(provider: String) = Unit

    override fun onProviderDisabled(provider: String) = Unit

    // ---------------------------------------------------------------- events
    private fun handleEvent(features: in.infrapulse.drivemode.sensor.EventFeatures) {
        // Ignore impacts recorded while stationary: these are usually the phone moving, not the car.
        val speed = features.speedMps
        if (speed < MIN_SPEED_MPS && latestLocation != null) return

        val classification: Classification = classifier.classify(features) ?: return
        if (classification.eventClass == EventClass.NORMAL) return

        val location = latestLocation ?: return
        if (location.hasAccuracy() && location.accuracy > MAX_GPS_ACCURACY_M) return

        val now = System.currentTimeMillis()
        if (now - lastEventAtMs < DEDUPE_WINDOW_MS) {
            val distance = haversineMeters(location.latitude, location.longitude, lastEventLat, lastEventLng)
            if (distance < DEDUPE_RADIUS_M) return
        }
        lastEventAtMs = now
        lastEventLat = location.latitude
        lastEventLng = location.longitude

        val entity = SensorEventEntity(
            clientEventId = UUID.randomUUID().toString(),
            detectedAtMs = now,
            latitude = location.latitude,
            longitude = location.longitude,
            gpsAccuracyM = if (location.hasAccuracy()) location.accuracy else null,
            speedMps = if (location.hasSpeed()) location.speed else null,
            classification = classification.eventClass.wireName,
            confidence = classification.confidence,
            severity = classifier.estimateSeverity(features.peakAccelMps2),
            peakAccelMps2 = features.peakAccelMps2,
            peakGyroRads = features.peakGyroRads,
            featuresJson = JSONObject()
                .put("peak_accel_mps2", features.peakAccelMps2.toDouble())
                .put("accel_std_mps2", features.accelStdMps2.toDouble())
                .put("rms_accel_mps2", features.rmsAccelMps2.toDouble())
                .put("peak_gyro_rads", features.peakGyroRads.toDouble())
                .put("gyro_std_rads", features.gyroStdRads.toDouble())
                .put("duration_ms", features.durationMs.toDouble())
                .put("zero_crossings", features.zeroCrossings.toDouble())
                .put("speed_mps", features.speedMps.toDouble())
                .toString(),
            modelVersion = classification.modelVersion,
        )

        eventsThisSession += 1
        scope.launch {
            dao.insertEvent(entity)
            SyncWorker.enqueueNow(applicationContext)
        }
        updateNotification(
            "Drive Mode is monitoring the road",
            "$eventsThisSession possible hazard${if (eventsThisSession == 1) "" else "s"} recorded this drive",
        )
        broadcastState("Recorded a possible ${classification.eventClass.wireName.replace('_', ' ')} (${(classification.confidence * 100).toInt()}%)")
    }

    private fun broadcastState(message: String) {
        val intent = Intent(STATE_BROADCAST).setPackage(packageName).putExtra("message", message)
        sendBroadcast(intent)
    }

    // ---------------------------------------------------------- notifications
    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(CHANNEL_ID, "Drive Mode", NotificationManager.IMPORTANCE_LOW).apply {
                description = "Shown while Drive Mode is monitoring road sensors"
            }
            getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
        }
    }

    private fun buildNotification(title: String, text: String): Notification {
        val open = PendingIntent.getActivity(
            this,
            0,
            Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
        val stop = PendingIntent.getService(
            this,
            1,
            Intent(this, DriveModeService::class.java).setAction(ACTION_STOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_dialog_info)
            .setContentTitle(title)
            .setContentText(text)
            .setOngoing(true)
            .setContentIntent(open)
            .addAction(0, "Stop", stop)
            .build()
    }

    private fun updateNotification(title: String, text: String) {
        getSystemService(NotificationManager::class.java).notify(NOTIFICATION_ID, buildNotification(title, text))
    }

    private fun hasLocationPermission(): Boolean {
        val fine = ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
        val coarse = ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED
        return fine || coarse
    }

    override fun onDestroy() {
        sensorManager.unregisterListener(this)
        locationManager.removeUpdates(this)
        classifier.close()
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    companion object {
        private const val TAG = "InfraPulseDriveMode"
        private const val CHANNEL_ID = "drive-mode"
        private const val NOTIFICATION_ID = 4201
        const val ACTION_START = "in.infrapulse.drivemode.START"
        const val ACTION_PAUSE = "in.infrapulse.drivemode.PAUSE"
        const val ACTION_STOP = "in.infrapulse.drivemode.STOP"
        const val STATE_BROADCAST = "in.infrapulse.drivemode.STATE"

        private const val MIN_SPEED_MPS = 2f
        private const val MAX_GPS_ACCURACY_M = 100f
        private const val DEDUPE_WINDOW_MS = 30_000L
        private const val DEDUPE_RADIUS_M = 15.0

        fun haversineMeters(lat1: Double, lng1: Double, lat2: Double, lng2: Double): Double {
            val earthRadius = 6_371_000.0
            val dLat = Math.toRadians(lat2 - lat1)
            val dLng = Math.toRadians(lng2 - lng1)
            val a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
                Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2)) *
                Math.sin(dLng / 2) * Math.sin(dLng / 2)
            return earthRadius * 2 * Math.asin(Math.sqrt(a))
        }
    }
}
