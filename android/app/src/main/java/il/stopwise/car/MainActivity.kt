package il.stopwise.car

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Bundle
import android.provider.Settings
import android.view.Gravity
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView

/** Phone-side screen: shows the trip the car has and asks for the two permissions the car buttons need. */
class MainActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val box = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(48, 96, 48, 48); gravity = Gravity.START }
        val info = TextView(this).apply { textSize = 18f }
        val call = Button(this).apply {
            text = getString(R.string.grant_call)
            setOnClickListener { requestPermissions(arrayOf(Manifest.permission.CALL_PHONE), 1) }
        }
        val overlay = Button(this).apply {
            text = getString(R.string.grant_overlay)
            setOnClickListener { startActivity(Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:$packageName"))) }
        }
        box.addView(TextView(this).apply { text = getString(R.string.open_hint); textSize = 16f })
        box.addView(call); box.addView(overlay); box.addView(info)
        setContentView(box)
        val p = Store.load(this)
        info.text = p?.trip?.stops?.drop(1)?.joinToString("\n") { it.name } ?: getString(R.string.no_trip)
        call.isEnabled = checkSelfPermission(Manifest.permission.CALL_PHONE) != PackageManager.PERMISSION_GRANTED
        overlay.isEnabled = !Settings.canDrawOverlays(this)
    }
}
