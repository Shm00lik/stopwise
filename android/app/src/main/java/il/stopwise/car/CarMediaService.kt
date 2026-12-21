package il.stopwise.car

import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.MediaPlayer
import android.net.Uri
import android.os.Bundle
import android.util.Log
import android.os.Handler
import android.os.Looper
import android.support.v4.media.MediaBrowserCompat.MediaItem
import android.support.v4.media.MediaDescriptionCompat
import android.support.v4.media.MediaMetadataCompat
import android.support.v4.media.session.MediaSessionCompat
import android.support.v4.media.session.PlaybackStateCompat
import android.telecom.TelecomManager
import android.widget.Toast
import androidx.media.MediaBrowserServiceCompat
import java.text.DateFormat
import java.util.Date

/**
 * Media app for Android Auto. Browse list = tonight's trip. Now Playing = the drive screen
 * (next pickup, three custom buttons). A silent looping track keeps the media session active.
 */
class CarMediaService : MediaBrowserServiceCompat() {
    private lateinit var session: MediaSessionCompat
    private var player: MediaPlayer? = null
    private var progress: Progress? = null
    private var thumb: android.graphics.Bitmap? = null
    private var thumbKey: String? = null

    override fun onCreate() {
        super.onCreate()
        session = MediaSessionCompat(this, "Stopwise").apply {
            setCallback(Callback())
            isActive = true
        }
        sessionToken = session.sessionToken
        refresh = { load(); notifyChildrenChanged(ROOT) }
        load()
    }

    override fun onDestroy() {
        refresh = null
        player?.release()
        session.release()
        super.onDestroy()
    }

    override fun onGetRoot(pkg: String, uid: Int, hints: Bundle?) = BrowserRoot(ROOT, null)

    override fun onLoadChildren(parentId: String, result: Result<MutableList<MediaItem>>) {
        val p = Store.load(this)
        val items = mutableListOf<MediaItem>()
        if (p == null) {
            items += item(IDLE, getString(R.string.no_trip_title), getString(R.string.no_trip_sub), appIcon(96))
        } else {
            val stops = p.trip.stops
            val last = stops.size - 1
            // the top row: arrival, tap to resume (opens the drive screen); picture = map of the route, or the sketch until/unless it loads
            items += item(TRIP, getString(R.string.continue_title, time(stops[last].eta)), getString(R.string.continue_sub, last, stops.drop(1).joinToString(" › ") { it.name }), thumb ?: RouteArt.of(p, 192), getString(R.string.g_trip))
            for (i in 1..last) items += friend(p, i, getString(R.string.g_order))
            loadThumb(p.trip)
        }
        result.sendResult(items)
    }

    /** Fetches the map picture once per trip, then refreshes the list. */
    private fun loadThumb(trip: Trip) {
        val key = trip.stops.joinToString("|") { it.lat.toString() + it.lon }
        if (key == thumbKey) return
        thumbKey = key
        thumb = null
        Thread {
            val bmp = MapThumb.load(applicationContext, trip)
            if (bmp != null) Handler(Looper.getMainLooper()).post { if (thumbKey == key) { thumb = bmp; notifyChildrenChanged(ROOT) } }
        }.start()
    }

    /** One timeline row like the web app's Result: time, +minutes from the previous stop, address. */
    private fun friend(p: Progress, i: Int, group: String): MediaItem {
        val s = p.trip.stops[i]
        val gap = Math.round((s.eta - p.trip.stops[i - 1].eta) / 60000.0)
        val sub = listOfNotNull(time(s.eta), "+$gap", s.address.ifBlank { null }).joinToString(" · ")
        return item("$STOP$i", s.name, sub, Avatar.of(s, 96, i == p.trip.stops.size - 1, dim = i < p.step), group)
    }

    private fun item(id: String, title: String, sub: String, icon: android.graphics.Bitmap?, group: String? = null) = MediaItem(
        MediaDescriptionCompat.Builder().setMediaId(id).setTitle(title).setSubtitle(sub).setIconBitmap(icon)
            .setExtras(group?.let { Bundle().apply { putString("android.media.browse.CONTENT_STYLE_GROUP_TITLE_HINT", it) } }).build(),
        MediaItem.FLAG_PLAYABLE,
    )

    private fun time(ms: Long) = DateFormat.getTimeInstance(DateFormat.SHORT).format(Date(ms))

    private fun appIcon(size: Int) = android.graphics.BitmapFactory.decodeResource(resources, R.mipmap.ic_launcher).let { android.graphics.Bitmap.createScaledBitmap(it, size, size, true) }

    private fun load() {
        progress = Store.load(this)
        if (progress == null) { player?.pause(); thumbKey = null; thumb = null }
        publish(playing = player?.isPlaying == true)
    }

    private fun startPlayer() {
        if (player == null) player = MediaPlayer.create(this, R.raw.silence)?.apply { isLooping = true }
        player?.start()
    }

    /** Pushes metadata and state (with the custom actions) to the session; this is what the car shows. */
    private fun publish(playing: Boolean) {
        val p = progress
        val cur = p?.current
        val meta = MediaMetadataCompat.Builder()
        when {
            p == null -> {
                meta.putString(MediaMetadataCompat.METADATA_KEY_TITLE, getString(R.string.no_trip_title))
                meta.putString(MediaMetadataCompat.METADATA_KEY_ARTIST, getString(R.string.no_trip_sub))
                meta.putBitmap(MediaMetadataCompat.METADATA_KEY_ALBUM_ART, appIcon(512))
            }
            cur == null -> meta.putString(MediaMetadataCompat.METADATA_KEY_TITLE, getString(R.string.trip_done))
            else -> {
                // name badge + "Name · time"; address and the next friend underneath
                meta.putString(MediaMetadataCompat.METADATA_KEY_TITLE, "${cur.name} · ${time(cur.eta)}")
                val next = p.trip.stops.getOrNull(p.step + 1)
                meta.putString(MediaMetadataCompat.METADATA_KEY_ARTIST, listOfNotNull(cur.address.ifBlank { null }, next?.let { getString(R.string.then_line, it.name, time(it.eta)) }).joinToString("\n"))
                meta.putBitmap(MediaMetadataCompat.METADATA_KEY_ALBUM_ART, Avatar.of(cur, 512, p.isDestination))
            }
        }
        session.setMetadata(meta.build())
        val st = PlaybackStateCompat.Builder()
            .setActions(PlaybackStateCompat.ACTION_PLAY_FROM_MEDIA_ID)
            .setState(if (p == null) PlaybackStateCompat.STATE_STOPPED else if (playing) PlaybackStateCompat.STATE_PLAYING else PlaybackStateCompat.STATE_PAUSED, PlaybackStateCompat.PLAYBACK_POSITION_UNKNOWN, 0f)
        if (cur != null) {
            st.addCustomAction(NAVIGATE, getString(R.string.navigate), R.drawable.ic_navigate)
            st.addCustomAction(CALL, getString(R.string.call), R.drawable.ic_call)
            if (!p.isDestination) st.addCustomAction(PICKED_UP, getString(R.string.picked_up), R.drawable.ic_check)
        }
        session.setPlaybackState(st.build())
    }

    private fun toast(s: String) = Toast.makeText(this, s, Toast.LENGTH_LONG).show()

    private fun wazeInstalled() = try { packageManager.getPackageInfo("com.waze", 0); true } catch (e: Exception) { false }

    private fun navigate() {
        val p = progress ?: return
        val cur = p.current ?: return
        val gmaps = NavChoice.pick(p.trip.nav, wazeInstalled()) == NavChoice.App.GMAPS
        val url = if (gmaps) Links.gmaps(cur) else Links.waze(cur)
        Log.i("StopwiseNav", "step=${p.step} stop=${cur.name} -> $url")
        val pkg = if (gmaps) "com.google.android.apps.maps" else "com.waze"
        val view = Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        try {
            startActivity(Intent(view).setPackage(pkg))
        } catch (e: Exception) {
            try { startActivity(view) } catch (e2: Exception) { toast(getString(R.string.no_nav_app)) }
        }
    }

    private fun call() {
        val cur = progress?.current ?: return
        if (cur.phone.isBlank()) return toast(getString(R.string.no_phone, cur.name))
        val uri = Uri.parse(Links.tel(cur.phone))
        if (checkSelfPermission(android.Manifest.permission.CALL_PHONE) == PackageManager.PERMISSION_GRANTED) {
            getSystemService(TelecomManager::class.java).placeCall(uri, null)
        } else {
            startActivity(Intent(Intent.ACTION_DIAL, uri).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        }
    }

    private fun setStep(p: Progress) {
        progress = p
        Store.saveStep(this, p.step)
        publish(playing = !p.done)
        notifyChildrenChanged(ROOT)
        if (p.done) player?.pause()
    }

    private inner class Callback : MediaSessionCompat.Callback() {
        override fun onPlay() { startPlayer(); publish(true) }
        override fun onPause() { player?.pause(); publish(false) }
        override fun onPlayFromMediaId(mediaId: String, extras: Bundle?) {
            val p = Store.load(this@CarMediaService) ?: return
            startPlayer()
            when {
                mediaId.startsWith(STOP) -> setStep(p.jump(mediaId.removePrefix(STOP).toInt()))
                else -> setStep(p)
            }
        }
        override fun onCustomAction(action: String, extras: Bundle?) {
            when (action) {
                NAVIGATE -> navigate()
                CALL -> call()
                PICKED_UP -> progress?.let { if (!it.done) setStep(it.advance()) }
            }
        }
    }

    companion object {
        const val ROOT = "root"
        const val TRIP = "trip"
        const val IDLE = "idle"
        const val STOP = "stop:"
        const val NAVIGATE = "il.stopwise.car.NAVIGATE"
        const val CALL = "il.stopwise.car.CALL"
        const val PICKED_UP = "il.stopwise.car.PICKED_UP"
        /** Set while the service runs, so a newly received trip refreshes the car's list. */
        var refresh: (() -> Unit)? = null
    }
}
