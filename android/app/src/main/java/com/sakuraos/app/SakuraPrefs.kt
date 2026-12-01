package com.sakuraos.app

import android.content.Context

object SakuraPrefs {
    private const val PREF_NAME = "sakuraos_native_prefs"
    private const val KEY_KEEP_ALIVE_ENABLED = "keep_alive_enabled"
    private const val KEY_NTFY_SERVER = "ntfy_server"
    private const val KEY_NTFY_TOPIC = "ntfy_topic"
    private const val KEY_NTFY_TOKEN = "ntfy_token"
    private const val KEY_FCM_TOKEN = "fcm_token"
    private const val KEY_USER_NAME = "user_name"
    private const val KEY_LAST_EVENT_TIME = "last_event_time"

    private fun prefs(context: Context) =
        context.applicationContext.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)

    fun isKeepAliveEnabled(context: Context): Boolean =
        prefs(context).getBoolean(KEY_KEEP_ALIVE_ENABLED, true)

    fun setKeepAliveEnabled(context: Context, enabled: Boolean) {
        prefs(context).edit().putBoolean(KEY_KEEP_ALIVE_ENABLED, enabled).apply()
    }

    fun saveNtfyConfig(
        context: Context,
        server: String,
        topic: String,
        token: String,
        userName: String
    ) {
        prefs(context).edit()
            .putString(KEY_NTFY_SERVER, server.trim().trimEnd('/'))
            .putString(KEY_NTFY_TOPIC, topic.trim())
            .putString(KEY_NTFY_TOKEN, token.trim())
            .putString(KEY_USER_NAME, userName.trim())
            .apply()
    }

    fun getNtfyServer(context: Context): String =
        prefs(context).getString(KEY_NTFY_SERVER, "") ?: ""

    fun getNtfyTopic(context: Context): String =
        prefs(context).getString(KEY_NTFY_TOPIC, "") ?: ""

    fun getNtfyToken(context: Context): String =
        prefs(context).getString(KEY_NTFY_TOKEN, "") ?: ""

    fun getUserName(context: Context): String =
        prefs(context).getString(KEY_USER_NAME, "") ?: ""

    fun hasNtfyConfig(context: Context): Boolean =
        getNtfyServer(context).isNotBlank() && getNtfyTopic(context).isNotBlank()

    fun getFcmToken(context: Context): String =
        prefs(context).getString(KEY_FCM_TOKEN, "") ?: ""

    fun saveFcmToken(context: Context, token: String) {
        prefs(context).edit().putString(KEY_FCM_TOKEN, token.trim()).apply()
    }

    fun getLastEventTimeSec(context: Context): Long =
        prefs(context).getLong(KEY_LAST_EVENT_TIME, 0L)

    fun setLastEventTimeSec(context: Context, epochSec: Long) {
        val current = getLastEventTimeSec(context)
        if (epochSec > current) {
            prefs(context).edit().putLong(KEY_LAST_EVENT_TIME, epochSec).apply()
        }
    }
}
