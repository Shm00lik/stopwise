package il.stopwise.car

import android.app.Activity
import android.content.ComponentName
import android.graphics.Typeface
import android.os.Bundle
import android.support.v4.media.MediaBrowserCompat
import android.support.v4.media.MediaMetadataCompat
import android.support.v4.media.session.MediaControllerCompat
import android.support.v4.media.session.PlaybackStateCompat
import android.view.Gravity
import android.widget.Button
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView

/** Connects to CarMediaService the way a car does (browse tree, now playing, custom actions) and draws what it gets. */
class ProbeActivity : Activity() {
    private lateinit var browser: MediaBrowserCompat
    private lateinit var list: LinearLayout
    private lateinit var art: ImageView
    private lateinit var now: TextView
    private lateinit var buttons: LinearLayout
    private var ctl: MediaControllerCompat? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val root = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(40, 80, 40, 40) }
        fun label(s: String) = TextView(this).apply { text = s; textSize = 13f; setTypeface(null, Typeface.BOLD); setPadding(0, 24, 0, 6) }
        list = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        art = ImageView(this).apply { layoutParams = LinearLayout.LayoutParams(360, 360) }
        now = TextView(this).apply { textSize = 20f }
        buttons = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        root.addView(label("BROWSE LIST (what the car lists)")); root.addView(list)
        root.addView(label("NOW PLAYING (what the car shows)")); root.addView(art); root.addView(now); root.addView(buttons)
        setContentView(ScrollView(this).apply { addView(root) })
        browser = MediaBrowserCompat(this, ComponentName(this, CarMediaService::class.java), object : MediaBrowserCompat.ConnectionCallback() {
            override fun onConnected() {
                ctl = MediaControllerCompat(this@ProbeActivity, browser.sessionToken).also { c ->
                    c.registerCallback(object : MediaControllerCompat.Callback() {
                        override fun onMetadataChanged(m: MediaMetadataCompat?) = draw()
                        override fun onPlaybackStateChanged(s: PlaybackStateCompat?) = draw()
                    })
                }
                draw()
                browser.subscribe(browser.root, object : MediaBrowserCompat.SubscriptionCallback() {
                    override fun onChildrenLoaded(parentId: String, children: MutableList<MediaBrowserCompat.MediaItem>) {
                        list.removeAllViews()
                        children.forEach { c ->
                            val row = LinearLayout(this@ProbeActivity).apply { gravity = Gravity.CENTER_VERTICAL; setPadding(0, 10, 0, 10) }
                            row.addView(ImageView(this@ProbeActivity).apply { layoutParams = LinearLayout.LayoutParams(120, 120); setImageBitmap(c.description.iconBitmap) })
                            row.addView(TextView(this@ProbeActivity).apply { textSize = 17f; setPadding(24, 0, 0, 0); text = "${c.description.title}\n${c.description.subtitle}" })
                            list.addView(row)
                        }
                    }
                })
            }
        }, null)
    }

    private fun draw() {
        val c = ctl ?: return
        val m = c.metadata?.description
        art.setImageBitmap(c.metadata?.getBitmap(MediaMetadataCompat.METADATA_KEY_ALBUM_ART))
        now.text = listOfNotNull(m?.title, m?.subtitle, m?.description).joinToString("\n")
        buttons.removeAllViews()
        c.playbackState?.customActions?.forEach { a ->
            buttons.addView(Button(this).apply { text = a.name; setOnClickListener { c.transportControls.sendCustomAction(a.action, null) } })
        }
        buttons.addView(Button(this).apply { text = "Start trip"; setOnClickListener { c.transportControls.playFromMediaId(CarMediaService.START, null) } })
    }

    override fun onStart() { super.onStart(); browser.connect() }
    override fun onStop() { super.onStop(); browser.disconnect() }
}
