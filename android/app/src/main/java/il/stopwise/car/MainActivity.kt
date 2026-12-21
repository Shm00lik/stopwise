package il.stopwise.car

import android.Manifest
import android.app.Activity
import android.app.AlertDialog
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.view.View
import android.webkit.GeolocationPermissions
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature

/**
 * The Stopwise website full screen (no address bar), plus the car hand-off: the site calls
 * StopwiseCar.send(tripJson) when Start driving is pressed. Anything that is not the site (Waze, Maps, tel:, other links)
 * opens in the right app, so this WebView only ever shows Stopwise.
 */
class MainActivity : Activity() {
    private lateinit var web: WebView
    private var setupDialog: AlertDialog? = null
    private var geo: Pair<String, GeolocationPermissions.Callback>? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val bg = Color.parseColor("#17182e") // the site's background, so the bars match
        window.statusBarColor = bg
        window.navigationBarColor = bg
        val debuggable = applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE != 0
        if (debuggable) WebView.setWebContentsDebuggingEnabled(true)
        val debugOrigin = getString(R.string.debug_origin) // empty except in debug builds
        val debugHost = if (debugOrigin.isEmpty()) "" else Uri.parse(debugOrigin).host ?: ""

        web = WebView(this)
        web.setBackgroundColor(bg)
        web.keepScreenOn = true // drive mode wants the screen on
        @Suppress("DEPRECATION")
        web.setOnApplyWindowInsetsListener { v, insets ->
            v.setPadding(insets.systemWindowInsetLeft, insets.systemWindowInsetTop + (8 * resources.displayMetrics.density).toInt(), insets.systemWindowInsetRight, insets.systemWindowInsetBottom)
            insets
        }
        with(web.settings) {
            javaScriptEnabled = true
            domStorageEnabled = true // saved friends and trips live here
            setGeolocationEnabled(true)
        }
        web.addJavascriptInterface(Bridge(), "StopwiseCar")
        // the site (even a deploy without the car hand-off code) writes the plan to localStorage; report it from there
        if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            WebViewCompat.addDocumentStartJavaScript(web, PlanImport.HOOK, setOfNotNull("https://$SITE_HOST", debugOrigin.ifEmpty { null }))
        }
        web.webViewClient = object : WebViewClient() {
            override fun onPageFinished(view: WebView, url: String) { view.evaluateJavascript(PlanImport.HOOK, null) } // fallback when document-start scripts are not supported

            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val uri = request.url
                if (uri.host == SITE_HOST || (debugHost.isNotEmpty() && uri.host == debugHost)) return false
                try { startActivity(Intent(Intent.ACTION_VIEW, uri)) } catch (e: Exception) { /* no app for it */ }
                return true
            }
        }
        web.webChromeClient = object : WebChromeClient() {
            override fun onGeolocationPermissionsShowPrompt(origin: String, callback: GeolocationPermissions.Callback) {
                if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED) {
                    callback.invoke(origin, true, false)
                } else {
                    geo = origin to callback
                    requestPermissions(arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION), REQ_GEO)
                }
            }
        }
        setContentView(web)
        web.systemUiVisibility = View.SYSTEM_UI_FLAG_LAYOUT_STABLE
        web.loadUrl(if (debuggable) intent.getStringExtra("url") ?: SITE else SITE) // debug builds can point at a local build for testing
    }

    private fun firstRunSetup() {
        val prefs = getSharedPreferences("setup", MODE_PRIVATE)
        val callOk = checkSelfPermission(Manifest.permission.CALL_PHONE) == PackageManager.PERMISSION_GRANTED
        if (prefs.getBoolean("later", false) || (callOk && Settings.canDrawOverlays(this))) return
        if (setupDialog?.isShowing == true) return
        setupDialog = AlertDialog.Builder(this)
            .setTitle(R.string.setup_title)
            .setMessage(R.string.setup_text)
            .setPositiveButton(R.string.grant_call) { _, _ ->
                requestPermissions(arrayOf(Manifest.permission.CALL_PHONE), REQ_CALL)
            }
            .setNeutralButton(R.string.grant_overlay) { _, _ ->
                startActivity(Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:$packageName")))
            }
            .setNegativeButton(R.string.later) { _, _ -> prefs.edit().putBoolean("later", true).apply() }
            .show()
    }

    override fun onResume() {
        super.onResume()
        if (::web.isInitialized) firstRunSetup() // asks again until both are granted or the user taps Later
    }

    override fun onRequestPermissionsResult(code: Int, permissions: Array<out String>, results: IntArray) {
        if (code == REQ_GEO) {
            geo?.let { (origin, cb) -> cb.invoke(origin, results.any { it == PackageManager.PERMISSION_GRANTED }, false) }
            geo = null
        }
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        if (web.canGoBack()) web.goBack() else super.onBackPressed()
    }

    private fun endTrip() {
        Store.clear(applicationContext)
        Handler(Looper.getMainLooper()).post { CarMediaService.refresh?.invoke() }
    }

    /** What the website calls from JavaScript. */
    private inner class Bridge {
        /** The raw saved plan from the localStorage hook. A new trip starts at its own step; unchanged trips leave the car's progress alone. */
        @JavascriptInterface
        fun plan(planJson: String) {
            if (PlanImport.ended(planJson)) return endTrip()
            val json = PlanImport.tripJson(planJson) ?: return
            val old = Store.load(applicationContext)?.trip
            if (old != null && Trip.parse(json)?.stops?.map { it.id to it.eta } == old.stops.map { it.id to it.eta }) return
            Store.saveTrip(applicationContext, json)
            Handler(Looper.getMainLooper()).post { CarMediaService.refresh?.invoke() }
        }

        /** End trip pressed on the site. */
        @JavascriptInterface
        fun clear() = endTrip()

        @JavascriptInterface
        fun send(json: String) {
            if (Trip.parse(json) == null) return
            Store.saveTrip(applicationContext, json)
            Handler(Looper.getMainLooper()).post { CarMediaService.refresh?.invoke() }
        }
    }

    companion object {
        const val SITE_HOST = "shm00lik.github.io"
        const val SITE = "https://$SITE_HOST/stopwise/"
        const val REQ_GEO = 2
        const val REQ_CALL = 3
    }
}
