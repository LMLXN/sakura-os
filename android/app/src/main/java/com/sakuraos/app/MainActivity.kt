package com.sakuraos.app

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.app.DownloadManager
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.view.WindowManager
import android.webkit.CookieManager
import android.webkit.DownloadListener
import android.webkit.URLUtil
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import com.google.firebase.messaging.FirebaseMessaging
import org.json.JSONObject
import java.lang.ref.WeakReference
import kotlin.math.ceil

class MainActivity : AppCompatActivity() {

    private lateinit var rootContainer: FrameLayout
    private lateinit var webView: WebView
    private var filePathCallback: ValueCallback<Array<Uri>>? = null
    private var pendingEventType: String? = null

    @Volatile
    private var safeTopCssPx: Int = 0

    @Volatile
    private var safeBottomCssPx: Int = 0

    @Volatile
    private var safeLeftCssPx: Int = 0

    @Volatile
    private var safeRightCssPx: Int = 0

    private val fileChooserLauncher =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
            val callback = filePathCallback
            filePathCallback = null
            if (callback == null) return@registerForActivityResult

            if (result.resultCode != Activity.RESULT_OK) {
                callback.onReceiveValue(null)
                return@registerForActivityResult
            }

            val data = result.data
            val uris = mutableListOf<Uri>()
            val clipData = data?.clipData
            if (clipData != null) {
                for (i in 0 until clipData.itemCount) {
                    clipData.getItemAt(i).uri?.let { uris.add(it) }
                }
            } else {
                data?.data?.let { uris.add(it) }
            }
            callback.onReceiveValue(if (uris.isNotEmpty()) uris.toTypedArray() else null)
        }

    private val notificationPermissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { _ ->
            KeepAliveService.restartIfEnabled(this)
        }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        currentInstance = WeakReference(this)

        NotificationHelper.ensureChannels(this)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            window.attributes.layoutInDisplayCutoutMode =
                WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            window.attributes.layoutInDisplayCutoutMode =
                WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            window.isStatusBarContrastEnforced = false
            window.isNavigationBarContrastEnforced = false
        }

        rootContainer = FrameLayout(this)
        applyStatusBarAppearance(isDark = false)
        webView = WebView(this)
        webView.setBackgroundColor(Color.TRANSPARENT)
        rootContainer.addView(
            webView,
            FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
        )
        setContentView(rootContainer)

        ViewCompat.setOnApplyWindowInsetsListener(rootContainer) { view, insets ->
            val bars = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
            )
            val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
            view.setPadding(0, 0, 0, ime.bottom)

            val density = resources.displayMetrics.density.coerceAtLeast(1f)
            safeTopCssPx = ceil(bars.top / density).toInt()
            safeBottomCssPx = if (ime.bottom > 0) 0 else ceil(bars.bottom / density).toInt()
            safeLeftCssPx = ceil(bars.left / density).toInt()
            safeRightCssPx = ceil(bars.right / density).toInt()
            pushSafeAreaInsetsToWeb()
            insets
        }
        ViewCompat.requestApplyInsets(rootContainer)

        if (BuildConfig.LOCAL_PREVIEW) {
            WebView.setWebContentsDebuggingEnabled(true)
        }
        setupWebView()
        setupBackNavigation()
        if (!BuildConfig.LOCAL_PREVIEW) {
            requestNotificationPermissionIfNeeded()
            fetchFcmTokenIfConfigured()
        }

        pendingEventType = intent?.getStringExtra(NotificationHelper.EXTRA_EVENT_TYPE)
        webView.loadUrl(BuildConfig.SITE_URL)
        if (!BuildConfig.LOCAL_PREVIEW) KeepAliveService.restartIfEnabled(this)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        val eventType = intent.getStringExtra(NotificationHelper.EXTRA_EVENT_TYPE)
        if (!eventType.isNullOrBlank()) {
            dispatchNotificationTapToWeb(eventType)
        } else {
            dispatchNotificationTapToWeb("home")
        }
    }

    override fun onPause() {
        super.onPause()
        CookieManager.getInstance().flush()
    }

    override fun onDestroy() {
        CookieManager.getInstance().flush()
        if (currentInstance?.get() === this) {
            currentInstance = null
        }
        webView.destroy()
        super.onDestroy()
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun setupWebView() {
        val cookieManager = CookieManager.getInstance()
        cookieManager.setAcceptCookie(true)
        cookieManager.setAcceptThirdPartyCookies(webView, true)

        with(webView.settings) {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            allowFileAccess = true
            allowContentAccess = true
            mediaPlaybackRequiresUserGesture = false
            cacheMode = WebSettings.LOAD_DEFAULT
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            userAgentString = "$userAgentString SakuraOSApp/${BuildConfig.VERSION_NAME}"
        }

        webView.addJavascriptInterface(SakuraBridge(this), "SakuraNative")

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: WebResourceRequest?
            ): Boolean {
                val uri = request?.url ?: return false
                val host = uri.host?.lowercase().orEmpty()
                val siteHost = Uri.parse(BuildConfig.SITE_URL).host?.lowercase().orEmpty()
                if (host == siteHost) {
                    return false
                }
                runCatching {
                    startActivity(Intent(Intent.ACTION_VIEW, uri))
                }
                return true
            }

            override fun onPageCommitVisible(view: WebView?, url: String?) {
                super.onPageCommitVisible(view, url)
                pushSafeAreaInsetsToWeb()
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                pushSafeAreaInsetsToWeb()
                CookieManager.getInstance().flush()
                val token = SakuraPrefs.getFcmToken(this@MainActivity)
                if (token.isNotBlank()) {
                    pushFcmTokenToWeb(token)
                }
                pendingEventType?.let { evt ->
                    pendingEventType = null
                    dispatchNotificationTapToWeb(evt)
                }
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(
                webView: WebView?,
                filePathCallback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?
            ): Boolean {
                this@MainActivity.filePathCallback?.onReceiveValue(null)
                this@MainActivity.filePathCallback = filePathCallback

                val intent = Intent(Intent.ACTION_GET_CONTENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = "*/*"
                    val acceptTypes = fileChooserParams?.acceptTypes?.filter { it.isNotBlank() }
                    if (!acceptTypes.isNullOrEmpty()) {
                        putExtra(Intent.EXTRA_MIME_TYPES, acceptTypes.toTypedArray())
                    }
                    putExtra(
                        Intent.EXTRA_ALLOW_MULTIPLE,
                        fileChooserParams?.mode == FileChooserParams.MODE_OPEN_MULTIPLE
                    )
                }

                return try {
                    fileChooserLauncher.launch(Intent.createChooser(intent, "选择照片或视频"))
                    true
                } catch (_: Exception) {
                    this@MainActivity.filePathCallback = null
                    false
                }
            }
        }

        webView.setDownloadListener(
            DownloadListener { url, userAgent, contentDisposition, mimeType, _ ->
                runCatching {
                    val fileName = URLUtil.guessFileName(url, contentDisposition, mimeType)
                    val request = DownloadManager.Request(Uri.parse(url)).apply {
                        setMimeType(mimeType)
                        val cookies = CookieManager.getInstance().getCookie(url)
                        if (!cookies.isNullOrBlank()) {
                            addRequestHeader("cookie", cookies)
                        }
                        addRequestHeader("User-Agent", userAgent)
                        setTitle(fileName)
                        setDescription("正在下载 SakuraOS 原图/视频")
                        setNotificationVisibility(
                            DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED
                        )
                        setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, fileName)
                    }
                    val dm = getSystemService(DownloadManager::class.java)
                    dm?.enqueue(request)
                    Toast.makeText(this, "已开始下载：$fileName", Toast.LENGTH_SHORT).show()
                }.onFailure {
                    Toast.makeText(this, "下载启动失败", Toast.LENGTH_SHORT).show()
                }
            }
        )
    }

    private fun setupBackNavigation() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (webView.canGoBack()) {
                    webView.goBack()
                } else {
                    moveTaskToBack(true)
                }
            }
        })
    }

    private fun requestNotificationPermissionIfNeeded() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val granted = ContextCompat.checkSelfPermission(
                this,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
            if (!granted) {
                notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
            }
        }
    }

    private fun fetchFcmTokenIfConfigured() {
        if (!BuildConfig.FIREBASE_CONFIGURED) return
        runCatching {
            FirebaseMessaging.getInstance().token.addOnSuccessListener { token ->
                if (!token.isNullOrBlank()) {
                    SakuraPrefs.saveFcmToken(applicationContext, token)
                    pushFcmTokenToWeb(token)
                }
            }
        }
    }

    @Suppress("DEPRECATION")
    fun applyStatusBarAppearance(isDark: Boolean) {
        val bgColor = if (isDark) Color.parseColor("#120710") else Color.parseColor("#D9A9BF")
        if (::rootContainer.isInitialized) {
            rootContainer.setBackgroundColor(bgColor)
        }
        window.statusBarColor = Color.TRANSPARENT
        window.navigationBarColor = Color.TRANSPARENT
        val controller = WindowInsetsControllerCompat(window, window.decorView)
        controller.isAppearanceLightStatusBars = !isDark
        controller.isAppearanceLightNavigationBars = !isDark
    }

    fun getSafeAreaInsetsJson(): String {
        return JSONObject()
            .put("top", safeTopCssPx)
            .put("bottom", safeBottomCssPx)
            .put("left", safeLeftCssPx)
            .put("right", safeRightCssPx)
            .toString()
    }

    private fun pushSafeAreaInsetsToWeb() {
        if (!::webView.isInitialized) return
        val js = """
            (function(){
              var r = document.documentElement;
              if (!r) return;
              r.style.setProperty('--sakura-safe-top', '${safeTopCssPx}px');
              r.style.setProperty('--sakura-safe-bottom', '${safeBottomCssPx}px');
              r.style.setProperty('--sakura-safe-left', '${safeLeftCssPx}px');
              r.style.setProperty('--sakura-safe-right', '${safeRightCssPx}px');
            })();
        """.trimIndent()
        webView.post { webView.evaluateJavascript(js, null) }
    }

    private fun pushFcmTokenToWeb(token: String) {
        val device = "${Build.BRAND} ${Build.MODEL}".trim()
        val js = "window.__SAKURA_ON_FCM_TOKEN__ && window.__SAKURA_ON_FCM_TOKEN__(${
            JSONObject.quote(token)
        }, ${JSONObject.quote(device)});"
        webView.post { webView.evaluateJavascript(js, null) }
    }

    private fun dispatchNotificationTapToWeb(eventType: String) {
        val js = "window.__SAKURA_ON_NOTIFICATION_TAP__ && window.__SAKURA_ON_NOTIFICATION_TAP__(${
            JSONObject.quote(eventType)
        });"
        webView.post { webView.evaluateJavascript(js, null) }
    }

    companion object {
        private var currentInstance: WeakReference<MainActivity>? = null

        fun notifyFcmTokenUpdated(token: String) {
            currentInstance?.get()?.let { activity ->
                activity.runOnUiThread { activity.pushFcmTokenToWeb(token) }
            }
        }
    }
}
