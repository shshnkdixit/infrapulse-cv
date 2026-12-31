package in.infrapulse.drivemode.data

import android.content.Context
import android.content.SharedPreferences
import android.provider.Settings
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import in.infrapulse.drivemode.BuildConfig
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.util.concurrent.TimeUnit

/**
 * Holds the signed-in Supabase session (encrypted at rest) and user consent.
 * Auth uses Supabase's email + password grant directly; no service keys are
 * ever shipped in the app — only the public anon key.
 */
class SessionStore(context: Context) {
    private val prefs: SharedPreferences = run {
        val masterKey = MasterKey.Builder(context)
            .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
            .build()
        EncryptedSharedPreferences.create(
            context,
            "infrapulse_session",
            masterKey,
            EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
            EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM,
        )
    }

    private val deviceIdValue: String = Settings.Secure.getString(context.contentResolver, Settings.Secure.ANDROID_ID)
        ?: "unknown-device"

    val deviceId: String get() = deviceIdValue
    val userEmail: String? get() = prefs.getString("email", null)
    val userId: String? get() = prefs.getString("user_id", null)

    var consentGranted: Boolean
        get() = prefs.getBoolean("consent", false)
        set(value) = prefs.edit().putBoolean("consent", value).apply()

    private val accessTokenValue: String? get() = prefs.getString("access_token", null)
    private val refreshTokenValue: String? get() = prefs.getString("refresh_token", null)
    private val expiresAtMs: Long get() = prefs.getLong("expires_at", 0L)

    val isSignedIn: Boolean get() = !refreshTokenValue.isNullOrBlank()

    private val http = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(20, TimeUnit.SECONDS)
        .build()

    /** Blocking sign-in; call from an IO dispatcher. Throws IllegalStateException on failure. */
    fun signIn(email: String, password: String) {
        require(BuildConfig.SUPABASE_URL.isNotBlank() && BuildConfig.SUPABASE_ANON_KEY.isNotBlank()) {
            "Supabase URL and anon key are not configured in gradle.properties"
        }
        val body = JSONObject().put("email", email).put("password", password).toString()
        val request = Request.Builder()
            .url("${BuildConfig.SUPABASE_URL.trimEnd('/')}/auth/v1/token?grant_type=password")
            .addHeader("apikey", BuildConfig.SUPABASE_ANON_KEY)
            .addHeader("Content-Type", "application/json")
            .post(body.toRequestBody("application/json".toMediaType()))
            .build()

        http.newCall(request).execute().use { response ->
            val text = response.body?.string().orEmpty()
            if (!response.isSuccessful) {
                throw IllegalStateException("Sign in failed (${response.code}). Check the email and password.")
            }
            val json = JSONObject(text)
            val user = json.optJSONObject("user")
            prefs.edit()
                .putString("access_token", json.getString("access_token"))
                .putString("refresh_token", json.getString("refresh_token"))
                .putLong("expires_at", System.currentTimeMillis() + json.optLong("expires_in", 3600) * 1000)
                .putString("email", email)
                .putString("user_id", user?.optString("id"))
                .apply()
        }
    }

    /** Returns a valid access token, refreshing it when close to expiry. */
    fun validAccessToken(): String? {
        val current = accessTokenValue
        if (!current.isNullOrBlank() && System.currentTimeMillis() < expiresAtMs - 60_000) return current
        val refresh = refreshTokenValue ?: return null
        val body = JSONObject().put("refresh_token", refresh).toString()
        val request = Request.Builder()
            .url("${BuildConfig.SUPABASE_URL.trimEnd('/')}/auth/v1/token?grant_type=refresh_token")
            .addHeader("apikey", BuildConfig.SUPABASE_ANON_KEY)
            .addHeader("Content-Type", "application/json")
            .post(body.toRequestBody("application/json".toMediaType()))
            .build()
        return try {
            http.newCall(request).execute().use { response ->
                if (!response.isSuccessful) return null
                val json = JSONObject(response.body?.string().orEmpty())
                val token = json.getString("access_token")
                prefs.edit()
                    .putString("access_token", token)
                    .putString("refresh_token", json.optString("refresh_token", refresh))
                    .putLong("expires_at", System.currentTimeMillis() + json.optLong("expires_in", 3600) * 1000)
                    .apply()
                token
            }
        } catch (error: Exception) {
            null
        }
    }

    fun signOut() {
        prefs.edit().remove("access_token").remove("refresh_token").remove("expires_at").remove("email").remove("user_id").apply()
    }
}
