package com.krishna.citycarracing

import android.annotation.SuppressLint
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.LinearLayout
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.WebViewAssetLoader
import org.json.JSONObject
import java.io.ByteArrayInputStream

/**
 * Main launcher activity for City Car Racing: Ultimate Drive.
 * - Uses a vertical LinearLayout with WebView (weight = 1) strictly ABOVE the native AdMob banner container
 *   so banners NEVER overlap racing controls, menus, or HUD elements.
 * - Serves bundled Vite/React/Three.js assets over https://appassets.androidplatform.net/ via WebViewAssetLoader.
 * - Blocks all external third-party web ad domains.
 */
class MainActivity : AppCompatActivity() {

    companion object {
        private const val ASSET_DOMAIN = "appassets.androidplatform.net"
        private const val ENTRY_URL = "https://$ASSET_DOMAIN/index.html"
        private val BLOCKED_WEB_AD_HOSTS = listOf(
            "gamemonetize.com",
            "crazygames.com",
            "gamedistribution.com",
            "y8.com",
            "imasdk.googleapis.com"
        )
    }

    private lateinit var webView: WebView
    private lateinit var bannerContainer: FrameLayout
    private lateinit var adMobManager: AdMobManager
    private lateinit var assetLoader: WebViewAssetLoader

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        WindowCompat.setDecorFitsSystemWindows(window, false)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        applyImmersiveFullscreen()

        // Vertical root layout ensures 0px overlap between WebView and native AdMob banner
        val rootLayout = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.parseColor("#060B10"))
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        }

        webView = WebView(this).apply {
            setBackgroundColor(Color.parseColor("#060B10"))
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                0,
                1f
            )
            overScrollMode = View.OVER_SCROLL_NEVER
            isVerticalScrollBarEnabled = false
            isHorizontalScrollBarEnabled = false
        }

        bannerContainer = FrameLayout(this).apply {
            setBackgroundColor(Color.parseColor("#060B10"))
            visibility = View.GONE
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            )
        }

        rootLayout.addView(webView)
        rootLayout.addView(bannerContainer)
        setContentView(rootLayout)

        // Forward display cutout & system bar safe-area insets to the WebView runtime
        ViewCompat.setOnApplyWindowInsetsListener(rootLayout) { _, insets ->
            val safe = insets.getInsets(
                WindowInsetsCompat.Type.displayCutout() or WindowInsetsCompat.Type.systemBars()
            )
            val density = resources.displayMetrics.density.coerceAtLeast(1f)
            val payload = JSONObject().apply {
                put("top", (safe.top / density).toInt())
                put("right", (safe.right / density).toInt())
                put("bottom", (safe.bottom / density).toInt())
                put("left", (safe.left / density).toInt())
            }
            dispatchJs("window.__ANDROID_INSETS__ = $payload; window.dispatchEvent(new Event('resize'));")
            insets
        }

        assetLoader = WebViewAssetLoader.Builder()
            .setDomain(ASSET_DOMAIN)
            .addPathHandler("/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        adMobManager = AdMobManager(
            activity = this,
            bannerContainer = bannerContainer,
            onBannerHeightChanged = { cssHeight ->
                dispatchJs("if (window.__ANDROID_ON_BANNER_HEIGHT__) { window.__ANDROID_ON_BANNER_HEIGHT__($cssHeight); }")
            },
            onBannerEvent = { event, message ->
                val safeMsg = JSONObject.quote(message)
                dispatchJs("if (window.__ANDROID_ON_BANNER_EVENT__) { window.__ANDROID_ON_BANNER_EVENT__('${event}', $safeMsg); }")
            },
            onInterstitialEvent = { event, message ->
                val safeMsg = JSONObject.quote(message)
                dispatchJs("if (window.__ANDROID_ON_INTERSTITIAL_EVENT__) { window.__ANDROID_ON_INTERSTITIAL_EVENT__('${event}', $safeMsg); }")
            }
        )

        configureWebView()
        registerBackNavigation()

        // Initialize Google AdMob SDK and load bundled Android web game
        adMobManager.initialize()
        webView.loadUrl(ENTRY_URL)
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun configureWebView() {
        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            mediaPlaybackRequiresUserGesture = false
            allowFileAccess = false
            allowContentAccess = false
            cacheMode = WebSettings.LOAD_DEFAULT
            useWideViewPort = true
            loadWithOverviewMode = true
            setSupportZoom(false)
            builtInZoomControls = false
            displayZoomControls = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
        }

        webView.addJavascriptInterface(AndroidAdMobBridge(), "AndroidAdMob")

        webView.webChromeClient = object : WebChromeClient() {}

        webView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView?,
                request: WebResourceRequest?
            ): WebResourceResponse? {
                val url = request?.url ?: return null
                val host = url.host?.lowercase() ?: ""

                // Block any third-party web ad network requests at the WebView layer
                if (BLOCKED_WEB_AD_HOSTS.any { host == it || host.endsWith(".$it") }) {
                    return WebResourceResponse(
                        "text/plain",
                        "UTF-8",
                        ByteArrayInputStream(ByteArray(0))
                    )
                }

                // Serve bundled assets from android/app/src/main/assets/www/
                if (host == ASSET_DOMAIN) {
                    val path = url.path ?: "/index.html"
                    val mappedUrl = if (path.startsWith("/www/")) {
                        url
                    } else {
                        url.buildUpon().path("/www${if (path == "/") "/index.html" else path}").build()
                    }
                    return assetLoader.shouldInterceptRequest(mappedUrl)
                }

                return super.shouldInterceptRequest(view, request)
            }

            override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: WebResourceRequest?
            ): Boolean {
                val uri = request?.url ?: return false
                val host = uri.host?.lowercase() ?: ""

                if (host == ASSET_DOMAIN) return false
                if (BLOCKED_WEB_AD_HOSTS.any { host == it || host.endsWith(".$it") }) {
                    return true
                }

                // Open legitimate external links (e.g. developer Instagram profiles) in system browser
                if (uri.scheme == "https" || uri.scheme == "http") {
                    try {
                        startActivity(Intent(Intent.ACTION_VIEW, uri))
                    } catch (_: Throwable) {
                        // Ignore when no browser app is installed
                    }
                    return true
                }
                return false
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                applyImmersiveFullscreen()
            }
        }
    }

    private fun registerBackNavigation() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                webView.evaluateJavascript(
                    "(function(){ return Boolean(window.CCR_HANDLE_BACK && window.CCR_HANDLE_BACK()); })();"
                ) { result ->
                    if (result != "true") {
                        moveTaskToBack(true)
                    }
                }
            }
        })
    }

    private fun applyImmersiveFullscreen() {
        val controller = WindowInsetsControllerCompat(window, window.decorView)
        controller.systemBarsBehavior =
            WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        controller.hide(WindowInsetsCompat.Type.systemBars())
    }

    private fun dispatchJs(script: String) {
        if (!::webView.isInitialized) return
        webView.post {
            try {
                webView.evaluateJavascript(script, null)
            } catch (_: Throwable) {
                // Ignore if WebView is shutting down
            }
        }
    }

    inner class AndroidAdMobBridge {
        @JavascriptInterface
        fun isReady(): Boolean = adMobManager.isInitialized

        @JavascriptInterface
        fun isTestMode(): Boolean = BuildConfig.ADMOB_TEST_MODE

        @JavascriptInterface
        fun showBanner() {
            adMobManager.showBanner()
        }

        @JavascriptInterface
        fun hideBanner() {
            adMobManager.hideBanner()
        }

        @JavascriptInterface
        fun preloadInterstitial() {
            adMobManager.preloadInterstitial()
        }

        @JavascriptInterface
        fun isInterstitialReady(): Boolean = adMobManager.isInterstitialLoaded

        @JavascriptInterface
        fun showInterstitial(): Boolean = adMobManager.showInterstitialIfReady()

        @JavascriptInterface
        fun setAppState(screen: String) {
            if (screen == "race") {
                adMobManager.hideBanner()
            }
        }

        @JavascriptInterface
        fun exitApp() {
            runOnUiThread { moveTaskToBack(true) }
        }

        @JavascriptInterface
        fun getBannerHeightPx(): Int = adMobManager.currentBannerHeightCssPx
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) {
            applyImmersiveFullscreen()
        }
    }

    override fun onPause() {
        super.onPause()
        adMobManager.onPause()
        if (::webView.isInitialized) {
            webView.onPause()
        }
    }

    override fun onResume() {
        super.onResume()
        applyImmersiveFullscreen()
        if (::webView.isInitialized) {
            webView.onResume()
        }
        adMobManager.onResume()
    }

    override fun onDestroy() {
        adMobManager.onDestroy()
        if (::webView.isInitialized) {
            webView.removeJavascriptInterface("AndroidAdMob")
            webView.loadUrl("about:blank")
            webView.destroy()
        }
        super.onDestroy()
    }
}
