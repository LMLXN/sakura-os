package com.sakuraos.app

import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage

class SakuraFirebaseMessagingService : FirebaseMessagingService() {

    override fun onNewToken(token: String) {
        super.onNewToken(token)
        SakuraPrefs.saveFcmToken(applicationContext, token)
        MainActivity.notifyFcmTokenUpdated(token)
    }

    override fun onMessageReceived(message: RemoteMessage) {
        super.onMessageReceived(message)
        val data = message.data
        val msgId = data["msgId"] ?: message.messageId
        val title = data["title"] ?: message.notification?.title ?: "SakuraOS 提醒"
        val body = data["body"] ?: message.notification?.body ?: ""
        val eventType = data["eventType"]

        if (body.isBlank()) return
        NotificationHelper.showMessageNotification(
            context = applicationContext,
            msgId = msgId,
            title = title,
            body = body,
            eventType = eventType
        )
    }
}
