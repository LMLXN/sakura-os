package com.sakuraos.app

import java.util.LinkedHashMap

/**
 * 防止 Firebase FCM 与国内直连 WebSocket 同时到达时弹出两条重复通知：
 * 1. 优先按 msgId 精确去重
 * 2. 同时按「标准化标题 + 正文」在 30 秒滑动窗口内去重
 */
object NotificationDeduper {
    private const val MAX_ENTRIES = 80
    private const val CONTENT_WINDOW_MS = 30_000L

    private val seenIds = LinkedHashMap<String, Long>(MAX_ENTRIES, 0.75f, true)
    private val seenContent = LinkedHashMap<String, Long>(MAX_ENTRIES, 0.75f, true)

    @Synchronized
    fun shouldShow(msgId: String?, title: String, body: String): Boolean {
        val now = System.currentTimeMillis()
        val cleanId = msgId?.trim().orEmpty()
        if (cleanId.isNotEmpty()) {
            if (seenIds.containsKey(cleanId)) {
                return false
            }
            seenIds[cleanId] = now
            trimMap(seenIds)
        }

        val fingerprint = normalize("$title|$body")
        val prevTime = seenContent[fingerprint]
        if (prevTime != null && now - prevTime < CONTENT_WINDOW_MS) {
            return false
        }
        seenContent[fingerprint] = now
        trimMap(seenContent)
        return true
    }

    private fun normalize(raw: String): String =
        raw.trim().replace(Regex("\\s+"), " ")

    private fun trimMap(map: LinkedHashMap<String, Long>) {
        val iter = map.entries.iterator()
        while (map.size > MAX_ENTRIES && iter.hasNext()) {
            iter.next()
            iter.remove()
        }
    }
}
