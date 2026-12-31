package in.infrapulse.drivemode

import android.Manifest
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.Build
import android.os.Bundle
import android.text.InputType
import android.view.ViewGroup
import android.widget.Button
import android.widget.CheckBox
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.lifecycle.lifecycleScope
import in.infrapulse.drivemode.data.AppDatabase
import in.infrapulse.drivemode.data.SessionStore
import in.infrapulse.drivemode.data.SyncWorker
import in.infrapulse.drivemode.sensor.EventClassifier
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/**
 * Single-screen Drive Mode controller: sign in, consent, permissions,
 * start / pause / stop, and sync status. UI is built programmatically to keep
 * the sample dependency-light.
 */
class MainActivity : AppCompatActivity() {
    private lateinit var sessionStore: SessionStore
    private lateinit var statusView: TextView
    private lateinit var authView: LinearLayout
    private lateinit var consentBox: CheckBox
    private lateinit var pendingView: TextView
    private lateinit var emailField: EditText
    private lateinit var passwordField: EditText

    private val stateReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            intent?.getStringExtra("message")?.let { statusView.text = it }
        }
    }

    private val permissionLauncher = registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { results ->
        val granted = results[Manifest.permission.ACCESS_FINE_LOCATION] == true ||
            results[Manifest.permission.ACCESS_COARSE_LOCATION] == true
        if (!granted) {
            Toast.makeText(this, "Location permission is required for Drive Mode.", Toast.LENGTH_LONG).show()
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        sessionStore = SessionStore(applicationContext)

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(48, 64, 48, 48)
            layoutParams = ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
        }

        val title = TextView(this).apply {
            text = "InfraPulse Drive Mode"
            textSize = 24f
        }
        root.addView(title)

        val subtitle = TextView(this).apply {
            text = "Detects possible potholes using phone sensors while you drive. No camera, no raw sensor storage."
            textSize = 13f
        }
        root.addView(subtitle)

        statusView = TextView(this).apply {
            text = if (sessionStore.isSignedIn) "Ready" else "Sign in with your InfraPulse account"
            textSize = 15f
        }
        root.addView(statusView)

        // ---- sign-in block
        authView = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        emailField = EditText(this).apply {
            hint = "Email"
            inputType = InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS
        }
        passwordField = EditText(this).apply {
            hint = "Password"
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
        }
        val signInButton = Button(this).apply { text = "Sign in" }
        signInButton.setOnClickListener { signIn() }
        authView.addView(emailField)
        authView.addView(passwordField)
        authView.addView(signInButton)
        root.addView(authView)

        val signOutButton = Button(this).apply { text = "Sign out" }
        signOutButton.setOnClickListener {
            sessionStore.signOut()
            refreshAuthUi()
            statusView.text = "Signed out"
        }
        root.addView(signOutButton)

        // ---- consent + permissions
        consentBox = CheckBox(this).apply {
            text = "I consent to anonymous road-impact detection while Drive Mode is on."
            isChecked = sessionStore.consentGranted
            setOnCheckedChangeListener { _, checked -> sessionStore.consentGranted = checked }
        }
        root.addView(consentBox)

        val permissionButton = Button(this).apply { text = "Grant location permission" }
        permissionButton.setOnClickListener { requestPermissions() }
        root.addView(permissionButton)

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val notificationButton = Button(this).apply { text = "Allow notifications" }
            notificationButton.setOnClickListener {
                permissionLauncher.launch(arrayOf(Manifest.permission.POST_NOTIFICATIONS))
            }
            root.addView(notificationButton)
        }

        // ---- controls
        val startButton = Button(this).apply { text = "Start Drive Mode" }
        startButton.setOnClickListener { sendService(DriveModeService.ACTION_START) }
        val pauseButton = Button(this).apply { text = "Pause" }
        pauseButton.setOnClickListener { sendService(DriveModeService.ACTION_PAUSE) }
        val stopButton = Button(this).apply { text = "Stop" }
        stopButton.setOnClickListener { sendService(DriveModeService.ACTION_STOP) }
        val syncButton = Button(this).apply { text = "Sync now" }
        syncButton.setOnClickListener { SyncWorker.enqueueNow(applicationContext) }
        root.addView(startButton)
        root.addView(pauseButton)
        root.addView(stopButton)
        root.addView(syncButton)

        // ---- battery / model info
        val batteryNote = TextView(this).apply {
            text = "Battery: uses the accelerometer and gyroscope at game rate (~50 Hz) plus GPS every 2 s. " +
                "Impact windows are classified on-device and only short event summaries are uploaded. Expect roughly 4–6% battery per hour of driving. " +
                "Place the phone flat in a mount for consistent readings; calibrate by driving a known road first."
            textSize = 12f
        }
        root.addView(batteryNote)

        val modelNote = TextView(this).apply {
            text = if (EventClassifier(applicationContext).isReady) {
                "Sensor model loaded — events will be classified on-device."
            } else {
                "No sensor model asset found. Drive Mode records nothing until sensor_classifier.tflite is added (see android/README.md)."
            }
            textSize = 12f
        }
        root.addView(modelNote)

        pendingView = TextView(this).apply { textSize = 12f }
        root.addView(pendingView)

        setContentView(root)
        refreshAuthUi()

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            registerReceiver(stateReceiver, IntentFilter(DriveModeService.STATE_BROADCAST), RECEIVER_NOT_EXPORTED)
        } else {
            @Suppress("DEPRECATION")
            registerReceiver(stateReceiver, IntentFilter(DriveModeService.STATE_BROADCAST))
        }
    }

    override fun onResume() {
        super.onResume()
        refreshPendingCount()
    }

    override fun onDestroy() {
        runCatching { unregisterReceiver(stateReceiver) }
        super.onDestroy()
    }

    private fun refreshAuthUi() {
        authView.visibility = if (sessionStore.isSignedIn) android.view.View.GONE else android.view.View.VISIBLE
        if (sessionStore.isSignedIn) {
            statusView.text = "Signed in as ${sessionStore.userEmail ?: "account"}"
        }
    }

    private fun refreshPendingCount() {
        lifecycleScope.launch {
            val pending = withContext(Dispatchers.IO) {
                AppDatabase.get(applicationContext).sensorDao().countPending()
            }
            pendingView.text = "Events waiting to sync: ${pending.size}"
        }
    }

    private fun signIn() {
        val email = emailField.text.toString().trim()
        val password = passwordField.text.toString()
        if (email.isBlank() || password.isBlank()) {
            Toast.makeText(this, "Enter your email and password.", Toast.LENGTH_SHORT).show()
            return
        }
        lifecycleScope.launch {
            try {
                withContext(Dispatchers.IO) { sessionStore.signIn(email, password) }
                passwordField.text.clear()
                refreshAuthUi()
                Toast.makeText(this@MainActivity, "Signed in.", Toast.LENGTH_SHORT).show()
            } catch (error: Exception) {
                Toast.makeText(this@MainActivity, error.message ?: "Sign in failed", Toast.LENGTH_LONG).show()
            }
        }
    }

    private fun requestPermissions() {
        permissionLauncher.launch(
            arrayOf(
                Manifest.permission.ACCESS_FINE_LOCATION,
                Manifest.permission.ACCESS_COARSE_LOCATION,
                Manifest.permission.POST_NOTIFICATIONS,
            ),
        )
    }

    private fun sendService(action: String) {
        if (action == DriveModeService.ACTION_START) {
            if (!sessionStore.isSignedIn) {
                Toast.makeText(this, "Sign in first.", Toast.LENGTH_SHORT).show()
                return
            }
            if (!consentBox.isChecked) {
                Toast.makeText(this, "Grant consent before starting Drive Mode.", Toast.LENGTH_SHORT).show()
                return
            }
            val fine = ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION) == android.content.pm.PackageManager.PERMISSION_GRANTED
            if (!fine) {
                requestPermissions()
                return
            }
        }
        val intent = Intent(this, DriveModeService::class.java).setAction(action)
        ContextCompat.startForegroundService(this, intent)
    }
}
