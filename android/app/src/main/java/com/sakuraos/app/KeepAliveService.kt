package com.sakuraos.app

import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import androidx.core.app.NotificationManagerCompat
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import org.json.JSONObject
import java.net.URLEncoder
import java.util.concurrent.TimeUnit
import kotlin.math.min

class KeepAliveService : Service() {

    private val mainHandler = Handler(Looper.getMainLooper())
    private val client: OkHttpClient by lazy {
        OkHttpClient.Builder()
            .pingInterval(25, TimeUnit.SECONDS)
            .readTimeout(0, TimeUnit.MILLISECONDS)
            .connectTimeout(15, TimeUnit.SECONDS)
            .retryOnConnectionFailure(true)
            .build()
    }

    private var webSocket: WebSocket? = null
    private var reconnectAttempt = 0
    private var destroyed = false
    private var networkCallback: ConnectivityManager.NetworkCallback? = null

    private val reconnectRunnable = Runnable {
        if (!destroyed) {
            connectSocket()
        }
    }

    override fun onCreate() {
        super.onCreate()
        NotificationHelper.ensureChannels(this)
        promoteForeground("正在连接 SakuraOS 实时通道…")
        registerNetworkWatcher()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) {
            stopSelf()
            return START_NOT_STICKY
        }

        if (!SakuraPrefs.isKeepAliveEnabled(this) || !SakuraPrefs.hasNtfyConfig(this)) {
            isConnected = false
            stopSelf()
            return START_NOT_STICKY
        }

        promoteForeground(if (isConnected) "已连接，等待 TA 的新消息" else "正在连接 SakuraOS 实时通道…")
        reconnectAttempt = 0
        connectSocket()
        return START_STICKY
    }

    override fun onDestroy() {
        destroyed = true
        isConnected = false
        mainHandler.removeCallbacks(reconnectRunnable)
        unregisterNetworkWatcher()
        webSocket?.close(1000, "service_stopped")
        webSocket = null
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    private fun promoteForeground(statusText: String) {
        val notification = NotificationHelper.buildKeepAliveNotification(this, statusText)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            ServiceCompat.startForeground(
                this,
                NotificationHelper.KEEPALIVE_NOTIFICATION_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC
            )
        } else {
            startForeground(NotificationHelper.KEEPALIVE_NOTIFICATION_ID, notification)
        }
    }

    private fun updateForegroundStatus(statusText: String) {
        runCatching {
            val notification = NotificationHelper.buildKeepAliveNotification(this, statusText)
            NotificationManagerCompat.from(this)
                .notify(NotificationHelper.KEEPALIVE_NOTIFICATION_ID, notification)
        }
    }

    private fun connectSocket() {
        mainHandler.removeCallbacks(reconnectRunnable)
        webSocket?.cancel()
        webSocket = null

        val server = SakuraPrefs.getNtfyServer(this)
        val topic = SakuraPrefs.getNtfyTopic(this)
        val token = SakuraPrefs.getNtfyToken(this)

        if (server.isBlank() || topic.isBlank()) {
            isConnected = false
            return
        }

        val wsBase = when {
            server.startsWith("https://") -> "wss://" + server.removePrefix("https://")
            server.startsWith("http://") -> "ws://" + server.removePrefix("http://")
            else -> "wss://$server"
        }.trimEnd('/')

        val encodedTopic = URLEncoder.encode(topic, "UTF-8")
        val lastSec = SakuraPrefs.getLastEventTimeSec(this)
        val nowSec = System.currentTimeMillis() / 1000L
        val sinceQuery = if (lastSec > 0L && nowSec - lastSec in 1L..600L) {
            "?since=${lastSec + 1}"
        } else {
            ""
        }

        val reqBuilder = Request.Builder().url("$wsBase/$encodedTopic/ws$sinceQuery")
        if (token.isNotBlank()) {
            reqBuilder.header("Authorization", "Bearer $token")
        }

        webSocket = client.newWebSocket(reqBuilder.build(), object : WebSocketListener() {
            override fun onOpen(ws: WebSocket, response: Response) {
                if (destroyed) return
                isConnected = true
                reconnectAttempt = 0
                val userLabel = SakuraPrefs.getUserName(this@KeepAliveService)
                val hint = if (userLabel.isNotBlank()) "$userLabel · 国内直连已就绪" else "国内直连已就绪"
                updateForegroundStatus(hint)
            }

            override fun onMessage(ws: WebSocket, text: String) {
                handleIncomingPayload(text)
            }

            override fun onClosed(ws: WebSocket, code: Int, reason: String) {
                isConnected = false
                if (!destroyed) {
                    scheduleReconnect()
                }
            }

            override fun onFailure(ws: WebSocket, t: Throwable, response: Response?) {
                isConnected = false
                if (!destroyed) {
                    updateForegroundStatus("网络波动，正在自动重连…")
                    scheduleReconnect()
                }
            }
        })
    }

    private fun handleIncomingPayload(raw: String) {
        runCatching {
            val json = JSONObject(raw)
            val event = json.optString("event", "")
            if (event != "message") return

            val id = json.optString("id", "")
            val title = json.optString("title", "SakuraOS 提醒")
            val message = json.optString("message", "")
            val timeSec = json.optLong("time", System.currentTimeMillis() / 1000L)

            if (timeSec > 0L) {
                SakuraPrefs.setLastEventTimeSec(this, timeSec)
            }

            if (message.isNotBlank()) {
                NotificationHelper.showMessageNotification(
                    context = applicationContext,
                    msgId = id,
                    title = title,
                    body = message,
                    eventType = null
                )
            }
        }
    }

    private fun scheduleReconnect() {
        reconnectAttempt += 1
        val delaySec = min(30L, (3L shl min(reconnectAttempt - 1, 3)))
        mainHandler.removeCallbacks(reconnectRunnable)
        mainHandler.postDelayed(reconnectRunnable, delaySec * 1000L)
    }

    private fun registerNetworkWatcher() {
        val cm = getSystemService(ConnectivityManager::class.java) ?: return
        val callback = object : ConnectivityManager.NetworkCallback() {
            override fun onAvailable(network: Network) {
                if (!destroyed && !isConnected) {
                    reconnectAttempt = 0
                    mainHandler.post { connectSocket() }
                }
            }
        }
        val req = NetworkRequest.Builder()
            .addCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
            .build()
        runCatching {
            cm.registerNetworkCallback(req, callback)
            networkCallback = callback
        }
    }

    private fun unregisterNetworkWatcher() {
        val cb = networkCallback ?: return
        val cm = getSystemService(ConnectivityManager::class.java) ?: return
        runCatching { cm.unregisterNetworkCallback(cb) }
        networkCallback = null
    }

    companion object {
        private const val ACTION_START = "com.sakuraos.app.action.KEEPALIVE_START"
        private const val ACTION_STOP = "com.sakuraos.app.action.KEEPALIVE_STOP"

        @Volatile
        var isConnected: Boolean = false
            private set

        fun start(context: Context) {
            if (!SakuraPrefs.isKeepAliveEnabled(context) || !SakuraPrefs.hasNtfyConfig(context)) {
                return
            }
            val intent = Intent(context, KeepAliveService::class.java).apply {
                action = ACTION_START
            }
            runCatching {
                ContextCompat.startForegroundService(context.applicationContext, intent)
            }
        }

        fun stop(context: Context) {
            val intent = Intent(context, KeepAliveService::class.java).apply {
                action = ACTION_STOP
            }
            runCatching {
                context.applicationContext.stopService(intent)
            }
            isConnected = false
        }

        fun restartIfEnabled(context: Context) {
            if (SakuraPrefs.isKeepAliveEnabled(context) && SakuraPrefs.hasNtfyConfig(context)) {
                start(context)
            } else {
                stop(context)
            }
        }
    }
}
