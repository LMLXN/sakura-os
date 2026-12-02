package com.sakuraos.app

import android.annotation.SuppressLint
import android.content.ComponentName
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import android.webkit.JavascriptInterface
import org.json.JSONObject

class SakuraBridge(private val activity: MainActivity) {

    @JavascriptInterface
    fun isNativeApp(): Boolean = true

    @JavascriptInterface
    fun getAppVersion(): String = BuildConfig.VERSION_NAME

    @JavascriptInterface
    fun getDeviceName(): String = "${Build.BRAND} ${Build.MODEL}".trim()

    @JavascriptInterface
    fun getFcmToken(): String = SakuraPrefs.getFcmToken(activity)

    @JavascriptInterface
    fun isFirebaseConfigured(): Boolean = BuildConfig.FIREBASE_CONFIGURED

    @JavascriptInterface
    fun syncKeepAliveConfig(configJson: String) {
        runCatching {
            val json = JSONObject(configJson)
            val server = json.optString("ntfyServer", "")
            val topic = json.optString("ntfyTopic", "")
            val token = json.optString("ntfyToken", "")
            val userName = json.optString("userName", "")
            if (server.isNotBlank() && topic.isNotBlank()) {
                SakuraPrefs.saveNtfyConfig(activity, server, topic, token, userName)
                activity.runOnUiThread {
                    KeepAliveService.restartIfEnabled(activity)
                }
            }
        }
    }

    @JavascriptInterface
    fun isKeepAliveEnabled(): Boolean = SakuraPrefs.isKeepAliveEnabled(activity)

    @JavascriptInterface
    fun setKeepAliveEnabled(enabled: Boolean) {
        SakuraPrefs.setKeepAliveEnabled(activity, enabled)
        activity.runOnUiThread {
            if (enabled) {
                KeepAliveService.start(activity)
            } else {
                KeepAliveService.stop(activity)
            }
        }
    }

    @JavascriptInterface
    fun isKeepAliveConnected(): Boolean = KeepAliveService.isConnected

    @JavascriptInterface
    fun isIgnoringBatteryOptimizations(): Boolean {
        val pm = activity.getSystemService(PowerManager::class.java) ?: return false
        return pm.isIgnoringBatteryOptimizations(activity.packageName)
    }

    @SuppressLint("BatteryLife")
    @JavascriptInterface
    fun requestIgnoreBatteryOptimizations() {
        activity.runOnUiThread {
            val intent = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS).apply {
                data = Uri.parse("package:${activity.packageName}")
            }
            runCatching {
                activity.startActivity(intent)
            }.onFailure {
                openAppSettings()
            }
        }
    }

    @JavascriptInterface
    fun openAppSettings() {
        activity.runOnUiThread {
            val miuiAutostart = Intent().apply {
                component = ComponentName(
                    "com.miui.securitycenter",
                    "com.miui.permcenter.autostart.AutoStartManagementActivity"
                )
            }
            val fallback = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
                data = Uri.parse("package:${activity.packageName}")
            }
            runCatching {
                activity.startActivity(miuiAutostart)
            }.onFailure {
                runCatching { activity.startActivity(fallback) }
            }
        }
    }

    @JavascriptInterface
    fun setStatusBarDark(isDark: Boolean) {
        activity.runOnUiThread {
            activity.applyStatusBarAppearance(isDark)
        }
    }

    @JavascriptInterface
    fun getSafeAreaInsetsJson(): String = activity.getSafeAreaInsetsJson()
}
