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
            items += item(START, getString(R.string.start_trip), p.trip.stops.drop(1).joinToString(" › ") { it.name }, null)
            val last = p.trip.stops.size - 1
            p.trip.stops.forEachIndexed { i, s ->
                // time first: the car cuts long subtitles at the end
                if (i > 0) items += item("$STOP$i", s.name, listOfNotNull(time(s.eta), s.address.ifBlank { null }).joinToString(" · "), Avatar.of(s, 96, i == last))
            }
        }
        result.sendResult(items)
    }

    private fun item(id: String, title: String, sub: String, icon: android.graphics.Bitmap?) = MediaItem(
        MediaDescriptionCompat.Builder().setMediaId(id).setTitle(title).setSubtitle(sub).setIconBitmap(icon).build(),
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
                val titleRes = if (p.isDestination) R.string.head_to else R.string.next_pickup
                meta.putString(MediaMetadataCompat.METADATA_KEY_TITLE, getString(titleRes, cur.name))
                meta.putString(MediaMetadataCompat.METADATA_KEY_ARTIST, listOfNotNull(getString(R.string.arrive_at, time(cur.eta)), cur.address.ifBlank { null }).joinToString(" · "))
                meta.putBitmap(MediaMetadataCompat.METADATA_KEY_ALBUM_ART, Avatar.of(cur, 512, p.isDestination))
                if (p.then.isNotEmpty()) meta.putString(MediaMetadataCompat.METADATA_KEY_ALBUM, getString(R.string.then, p.then.joinToString(", ")))
            }
        }
        session.setMetadata(meta.build())
        val st = PlaybackStateCompat.Builder()
            .setActions(PlaybackStateCompat.ACTION_PLAY or PlaybackStateCompat.ACTION_PAUSE or PlaybackStateCompat.ACTION_PLAY_PAUSE or PlaybackStateCompat.ACTION_PLAY_FROM_MEDIA_ID)
            .setState(if (playing) PlaybackStateCompat.STATE_PLAYING else PlaybackStateCompat.STATE_PAUSED, 0, 1f)
        if (cur != null) {
            st.addCustomAction(NAVIGATE, getString(R.string.navigate), R.drawable.ic_navigate)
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
        if (p.done) player?.pause()
    }

    private inner class Callback : MediaSessionCompat.Callback() {
        override fun onPlay() { startPlayer(); publish(true) }
        override fun onPause() { player?.pause(); publish(false) }
        override fun onPlayFromMediaId(mediaId: String, extras: Bundle?) {
            val p = Store.load(this@CarMediaService) ?: return
            startPlayer()
            setStep(if (mediaId.startsWith(STOP)) p.jump(mediaId.removePrefix(STOP).toInt()) else p.jump(1))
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
        const val START = "start"
        const val STOP = "stop:"
        const val NAVIGATE = "il.stopwise.car.NAVIGATE"
        const val CALL = "il.stopwise.car.CALL"
        const val PICKED_UP = "il.stopwise.car.PICKED_UP"
        /** Set while the service runs, so a newly received trip refreshes the car's list. */
        var refresh: (() -> Unit)? = null
    }
}
