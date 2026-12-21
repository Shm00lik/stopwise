package il.stopwise.car

import android.app.Activity
import android.os.Bundle

/** Invisible: stores the trip the web app sent and closes, so the web app stays on screen. */
class TripReceiverActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val json = intent?.getStringExtra("trip")
        if (intent?.data?.host == "end") {
            Store.clear(this)
            CarMediaService.refresh?.invoke()
        } else if (Trip.parse(json) != null) {
            Store.saveTrip(this, json!!)
            CarMediaService.refresh?.invoke()
        }
        finish()
    }
}
