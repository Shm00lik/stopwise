package il.stopwise.car

import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.MediaPlayer
import android.net.Uri
import android.os.Bundle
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
        if (p != null) {
            val stops = p.trip.stops
            val last = stops.size - 1
            val gmaps = p.trip.nav == "gmaps"
            val app = getString(if (gmaps) R.string.gmaps else R.string.waze)
            items += item(TRIP, getString(R.string.arrive_at, time(stops[last].eta)), getString(R.string.trip_summary, last, stops.drop(1).joinToString(" › ") { it.name }), RouteArt.of(p, 192), getString(R.string.g_trip))
            if (!p.done) {
                val cur = stops[p.step]
                items += item(GO, getString(R.string.go_with, app, cur.name), getString(R.string.opens_to, app, cur.address.ifBlank { cur.name }), Avatar.nav(gmaps, 96), getString(R.string.g_next))
                if (cur.phone.isNotBlank()) items += item(CALL_ROW, getString(R.string.call_name, cur.name), cur.phone, glyph(R.drawable.ic_call, "#7be0b0"))
                if (!p.isDestination) items += item(DONE_ROW, getString(R.string.picked_name, cur.name), getString(R.string.then_line, stops[p.step + 1].name, time(stops[p.step + 1].eta)), glyph(R.drawable.ic_check, "#ffd36e"))
            }
            for (i in 1..last) items += friend(p, i, getString(R.string.g_order))
        }
        result.sendResult(items)
    }

    /** Round coloured button picture for an action row (white glyph from a vector drawable). */
    private fun glyph(res: Int, bg: String): android.graphics.Bitmap {
        val size = 96
        val bmp = android.graphics.Bitmap.createBitmap(size, size, android.graphics.Bitmap.Config.ARGB_8888)
        val c = android.graphics.Canvas(bmp)
        val p = android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG)
        p.color = android.graphics.Color.parseColor(bg)
        c.drawCircle(size / 2f, size / 2f, size / 2f, p)
        getDrawable(res)?.mutate()?.let { it.setTint(android.graphics.Color.parseColor("#1a1a38")); it.setBounds(size / 5, size / 5, size - size / 5, size - size / 5); it.draw(c) }
        return bmp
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

    private fun load() {
        progress = Store.load(this)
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
            p == null -> meta.putString(MediaMetadataCompat.METADATA_KEY_TITLE, getString(R.string.no_trip))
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
            .setState(if (playing) PlaybackStateCompat.STATE_PLAYING else PlaybackStateCompat.STATE_PAUSED, PlaybackStateCompat.PLAYBACK_POSITION_UNKNOWN, 0f)
        if (cur != null) {
            val gm = p.trip.nav == "gmaps"
            st.addCustomAction(NAVIGATE, getString(if (gm) R.string.gmaps else R.string.waze), if (gm) R.drawable.ic_gmaps else R.drawable.ic_waze)
            st.addCustomAction(CALL, getString(R.string.call), R.drawable.ic_call)
            if (!p.isDestination) st.addCustomAction(PICKED_UP, getString(R.string.picked_up), R.drawable.ic_check)
        }
        session.setPlaybackState(st.build())
    }

    private fun toast(s: String) = Toast.makeText(this, s, Toast.LENGTH_LONG).show()

    private fun navigate() {
        val p = progress ?: return
        val cur = p.current ?: return
        val url = if (p.trip.nav == "gmaps") Links.gmaps(p.trip.stops.drop(p.step)) else Links.waze(cur)
        val pkg = if (p.trip.nav == "gmaps") "com.google.android.apps.maps" else "com.waze"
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
                mediaId == CALL_ROW -> call()
                mediaId == DONE_ROW -> progress?.let { if (!it.done) setStep(it.advance()) }
                mediaId == GO -> { setStep(p); navigate() }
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
        const val GO = "go"
        const val CALL_ROW = "callrow"
        const val DONE_ROW = "donerow"
        const val STOP = "stop:"
        const val NAVIGATE = "il.stopwise.car.NAVIGATE"
        const val CALL = "il.stopwise.car.CALL"
        const val PICKED_UP = "il.stopwise.car.PICKED_UP"
        /** Set while the service runs, so a newly received trip refreshes the car's list. */
        var refresh: (() -> Unit)? = null
    }
}
