package com.krishna.citycarracing

import android.app.Activity
import android.os.Build
import android.util.DisplayMetrics
import android.util.Log
import android.view.Gravity
import android.view.View
import android.widget.FrameLayout
import com.google.android.gms.ads.AdError
import com.google.android.gms.ads.AdListener
import com.google.android.gms.ads.AdRequest
import com.google.android.gms.ads.AdSize
import com.google.android.gms.ads.AdView
import com.google.android.gms.ads.FullScreenContentCallback
import com.google.android.gms.ads.LoadAdError
import com.google.android.gms.ads.MobileAds
import com.google.android.gms.ads.interstitial.InterstitialAd
import com.google.android.gms.ads.interstitial.InterstitialAdLoadCallback

/**
 * Native Google AdMob manager for City Car Racing: Ultimate Drive.
 * - Uses BuildConfig IDs: Google official test IDs in debug, production IDs in release.
 * - Manages a single anchored adaptive banner placed strictly BELOW the WebView container.
 * - Preloads interstitial ads and reloads automatically after dismiss or failure.
 * - Intentionally omits rewarded ads and all third-party web ad SDKs.
 */
class AdMobManager(
    private val activity: Activity,
    private val bannerContainer: FrameLayout,
    private val onBannerHeightChanged: (cssHeightPx: Int) -> Unit,
    private val onBannerEvent: (event: String, message: String) -> Unit,
    private val onInterstitialEvent: (event: String, message: String) -> Unit
) {
    companion object {
        private const val TAG = "CCR_ADMOB"
    }

    @Volatile
    var isInitialized: Boolean = false
        private set

    @Volatile
    var isInterstitialLoaded: Boolean = false
        private set

    @Volatile
    var currentBannerHeightCssPx: Int = 0
        private set

    private var bannerView: AdView? = null
    private var bannerRequestedVisible: Boolean = false
    private var bannerLoaded: Boolean = false
    private var isBannerLoading: Boolean = false

    private var interstitialAd: InterstitialAd? = null
    private var isInterstitialLoading: Boolean = false
    private var isDestroyed: Boolean = false

    fun initialize() {
        if (isInitialized || isDestroyed) return
        Log.d(TAG, "Initializing Google Mobile Ads (testMode=${BuildConfig.ADMOB_TEST_MODE})")
        try {
            MobileAds.initialize(activity) { status ->
                if (isDestroyed) return@initialize
                isInitialized = true
                Log.d(TAG, "MobileAds initialized: ${status.adapterStatusMap.keys}")
                activity.runOnUiThread {
                    if (isDestroyed) return@runOnUiThread
                    preloadInterstitial()
                    if (bannerRequestedVisible) {
                        ensureAndLoadBanner()
                    }
                }
            }
        } catch (ex: Throwable) {
            Log.e(TAG, "MobileAds init failed gracefully: ${ex.message}", ex)
        }
    }

    private fun computeBannerAdSize(): AdSize {
        val density = activity.resources.displayMetrics.density.coerceAtLeast(1f)
        val containerWidthPx = bannerContainer.width.takeIf { it > 0 } ?: run {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                activity.windowManager.currentWindowMetrics.bounds.width()
            } else {
                val metrics = DisplayMetrics()
                @Suppress("DEPRECATION")
                activity.windowManager.defaultDisplay.getMetrics(metrics)
                metrics.widthPixels
            }
        }
        val adWidthDp = (containerWidthPx / density).toInt().coerceAtLeast(320)
        return AdSize.getCurrentOrientationAnchoredAdaptiveBannerAdSize(activity, adWidthDp)
    }

    private fun ensureAndLoadBanner() {
        if (isDestroyed || !isInitialized) return
        if (bannerView == null) {
            val view = AdView(activity).apply {
                adUnitId = BuildConfig.ADMOB_BANNER_UNIT_ID
                setAdSize(computeBannerAdSize())
                adListener = object : AdListener() {
                    override fun onAdLoaded() {
                        if (isDestroyed) return
                        bannerLoaded = true
                        isBannerLoading = false
                        Log.d(TAG, "Banner loaded (${BuildConfig.ADMOB_BANNER_UNIT_ID})")
                        if (bannerRequestedVisible) {
                            bannerContainer.visibility = View.VISIBLE
                            reportBannerHeight()
                        }
                        onBannerEvent("loaded", "")
                    }

                    override fun onAdFailedToLoad(error: LoadAdError) {
                        if (isDestroyed) return
                        bannerLoaded = false
                        isBannerLoading = false
                        Log.w(TAG, "Banner failed to load: ${error.code} ${error.message}")
                        bannerContainer.visibility = View.GONE
                        currentBannerHeightCssPx = 0
                        onBannerHeightChanged(0)
                        onBannerEvent("failed", error.message)
                    }
                }
            }
            bannerContainer.removeAllViews()
            val params = FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.WRAP_CONTENT,
                Gravity.CENTER
            )
            bannerContainer.addView(view, params)
            bannerView = view
        }

        if (!bannerLoaded && !isBannerLoading) {
            isBannerLoading = true
            try {
                bannerView?.loadAd(AdRequest.Builder().build())
            } catch (ex: Throwable) {
                isBannerLoading = false
                Log.w(TAG, "Banner loadAd exception: ${ex.message}")
            }
        } else if (bannerLoaded && bannerRequestedVisible) {
            bannerContainer.visibility = View.VISIBLE
            bannerView?.resume()
            reportBannerHeight()
        }
    }

    private fun reportBannerHeight() {
        bannerContainer.post {
            if (isDestroyed) return@post
            val density = activity.resources.displayMetrics.density.coerceAtLeast(1f)
            val heightPx = if (bannerContainer.visibility == View.VISIBLE) bannerContainer.height else 0
            val cssPx = (heightPx / density).toInt().coerceAtLeast(0)
            currentBannerHeightCssPx = cssPx
            onBannerHeightChanged(cssPx)
        }
    }

    fun showBanner() {
        bannerRequestedVisible = true
        activity.runOnUiThread {
            if (isDestroyed) return@runOnUiThread
            if (!isInitialized) {
                // Will auto-load once MobileAds finishes initializing
                return@runOnUiThread
            }
            ensureAndLoadBanner()
        }
    }

    fun hideBanner() {
        bannerRequestedVisible = false
        currentBannerHeightCssPx = 0
        activity.runOnUiThread {
            if (isDestroyed) return@runOnUiThread
            bannerContainer.visibility = View.GONE
            bannerView?.pause()
            onBannerHeightChanged(0)
        }
    }

    fun preloadInterstitial() {
        if (isDestroyed || !isInitialized) return
        activity.runOnUiThread {
            if (isDestroyed || interstitialAd != null || isInterstitialLoading) return@runOnUiThread
            isInterstitialLoading = true
            Log.d(TAG, "Preloading interstitial (${BuildConfig.ADMOB_INTERSTITIAL_UNIT_ID})")
            try {
                InterstitialAd.load(
                    activity,
                    BuildConfig.ADMOB_INTERSTITIAL_UNIT_ID,
                    AdRequest.Builder().build(),
                    object : InterstitialAdLoadCallback() {
                        override fun onAdLoaded(ad: InterstitialAd) {
                            if (isDestroyed) return
                            interstitialAd = ad
                            isInterstitialLoading = false
                            isInterstitialLoaded = true
                            Log.d(TAG, "Interstitial loaded and ready")
                            attachInterstitialCallbacks(ad)
                            onInterstitialEvent("loaded", "")
                        }

                        override fun onAdFailedToLoad(error: LoadAdError) {
                            if (isDestroyed) return
                            interstitialAd = null
                            isInterstitialLoading = false
                            isInterstitialLoaded = false
                            Log.w(TAG, "Interstitial failed to load: ${error.code} ${error.message}")
                            onInterstitialEvent("failed_to_load", error.message)
                        }
                    }
                )
            } catch (ex: Throwable) {
                isInterstitialLoading = false
                isInterstitialLoaded = false
                Log.w(TAG, "Interstitial load exception: ${ex.message}")
            }
        }
    }

    private fun attachInterstitialCallbacks(ad: InterstitialAd) {
        ad.fullScreenContentCallback = object : FullScreenContentCallback() {
            override fun onAdShowedFullScreenContent() {
                Log.d(TAG, "Interstitial shown")
                onInterstitialEvent("opened", "")
            }

            override fun onAdDismissedFullScreenContent() {
                Log.d(TAG, "Interstitial dismissed; reloading next")
                interstitialAd = null
                isInterstitialLoaded = false
                onInterstitialEvent("dismissed", "")
                preloadInterstitial()
            }

            override fun onAdFailedToShowFullScreenContent(error: AdError) {
                Log.w(TAG, "Interstitial failed to show: ${error.code} ${error.message}")
                interstitialAd = null
                isInterstitialLoaded = false
                onInterstitialEvent("failed_to_show", error.message)
                preloadInterstitial()
            }
        }
    }

    /**
     * Thread-safe check invoked from JavascriptInterface.
     * Returns true immediately when a loaded interstitial is dispatched to the UI thread.
     */
    fun showInterstitialIfReady(): Boolean {
        if (isDestroyed || !isInterstitialLoaded || interstitialAd == null) {
            preloadInterstitial()
            return false
        }
        val adToShow = interstitialAd ?: return false
        activity.runOnUiThread {
            if (isDestroyed) return@runOnUiThread
            try {
                adToShow.show(activity)
            } catch (ex: Throwable) {
                Log.w(TAG, "Interstitial show exception: ${ex.message}")
                interstitialAd = null
                isInterstitialLoaded = false
                onInterstitialEvent("failed_to_show", ex.message ?: "Show error")
                preloadInterstitial()
            }
        }
        return true
    }

    fun onPause() {
        bannerView?.pause()
    }

    fun onResume() {
        if (bannerRequestedVisible && bannerLoaded) {
            bannerView?.resume()
        }
    }

    fun onDestroy() {
        isDestroyed = true
        bannerView?.destroy()
        bannerView = null
        interstitialAd = null
        isInterstitialLoaded = false
    }
}
