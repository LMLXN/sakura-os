package com.sakuraos.app

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.BitmapFactory
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import java.util.concurrent.atomic.AtomicInteger

object NotificationHelper {
    const val CHANNEL_MESSAGES = "sakura_messages"
    const val CHANNEL_KEEPALIVE = "sakura_keepalive"
    const val KEEPALIVE_NOTIFICATION_ID = 1001
    const val EXTRA_EVENT_TYPE = "extra_event_type"

    private val nextNotificationId = AtomicInteger(2000)

    fun ensureChannels(context: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val manager = context.getSystemService(NotificationManager::class.java) ?: return

        val msgChannel = NotificationChannel(
            CHANNEL_MESSAGES,
            "SakuraOS 消息提醒",
            NotificationManager.IMPORTANCE_HIGH
        ).apply {
            description = "伴侣的想对你说、心情更新、碎碎念与相册动态提醒"
            enableVibration(true)
            vibrationPattern = longArrayOf(0, 180, 100, 180)
            enableLights(true)
            lightColor = 0xFFF43F5E.toInt()
            lockscreenVisibility = Notification.VISIBILITY_PUBLIC
        }

        val keepAliveChannel = NotificationChannel(
            CHANNEL_KEEPALIVE,
            "后台直连保活服务",
            NotificationManager.IMPORTANCE_MIN
        ).apply {
            description = "用于国内免代理实时接收 SakuraOS 消息（可设为静默折叠，请勿关闭整个应用通知）"
            setShowBadge(false)
            enableVibration(false)
            setSound(null, null)
            lockscreenVisibility = Notification.VISIBILITY_SECRET
        }

        manager.createNotificationChannel(msgChannel)
        manager.createNotificationChannel(keepAliveChannel)
    }

    fun buildKeepAliveNotification(context: Context, statusText: String): Notification {
        ensureChannels(context)
        val openIntent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val pending = PendingIntent.getActivity(
            context,
            1001,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        return NotificationCompat.Builder(context, CHANNEL_KEEPALIVE)
            .setSmallIcon(R.drawable.ic_stat_sakura)
            .setColor(ContextCompat.getColor(context, R.color.sakura_accent))
            .setContentTitle("SakuraOS 实时守护中")
            .setContentText(statusText)
            .setOngoing(true)
            .setSilent(true)
            .setPriority(NotificationCompat.PRIORITY_MIN)
            .setCategory(NotificationCompat.CATEGORY_SERVICE)
            .setContentIntent(pending)
            .build()
    }

    fun showMessageNotification(
        context: Context,
        msgId: String?,
        title: String,
        body: String,
        eventType: String?
    ) {
        ensureChannels(context)
        if (!NotificationDeduper.shouldShow(msgId, title, body)) {
            return
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) !=
            PackageManager.PERMISSION_GRANTED
        ) {
            return
        }

        val notifId = nextNotificationId.incrementAndGet()
        val tapIntent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
            if (!eventType.isNullOrBlank()) {
                putExtra(EXTRA_EVENT_TYPE, eventType)
            }
        }
        val pending = PendingIntent.getActivity(
            context,
            notifId,
            tapIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val largeIcon = runCatching {
            BitmapFactory.decodeResource(context.resources, R.drawable.ic_sakura_large)
        }.getOrNull()

        val notification = NotificationCompat.Builder(context, CHANNEL_MESSAGES)
            .setSmallIcon(R.drawable.ic_stat_sakura)
            .setLargeIcon(largeIcon)
            .setColor(ContextCompat.getColor(context, R.color.sakura_accent))
            .setContentTitle(title.ifBlank { "SakuraOS 提醒" })
            .setContentText(body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(body))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_MESSAGE)
            .setAutoCancel(true)
            .setDefaults(NotificationCompat.DEFAULT_ALL)
            .setContentIntent(pending)
            .build()

        NotificationManagerCompat.from(context).notify(notifId, notification)
    }
}
