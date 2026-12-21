package il.stopwise.car

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Typeface

/** Round coloured initial, like the friend's circle in the web app. Used as the car's list icon and Now Playing picture. */
object Avatar {
    // same palette and hash as src/core/friends.ts, so a friend has the same colour on the phone and in the car
    private val palette = listOf("#ff8f7e", "#6ec1ff", "#c6a8ff", "#7be0b0", "#ffd36e", "#ff9fc8", "#7fe3e0", "#ffb072")

    fun color(id: String): Int {
        var h = 0L
        for (ch in id) h = (h * 31 + ch.code) and 0xFFFFFFFFL
        return Color.parseColor(palette[(h % palette.size).toInt()])
    }

    private val cache = HashMap<String, Bitmap>()

    fun of(stop: Stop, size: Int, destination: Boolean = false, dim: Boolean = false): Bitmap = cache.getOrPut("${stop.id}/$size/$destination/$dim") {
        val bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
        val c = Canvas(bmp)
        val p = Paint(Paint.ANTI_ALIAS_FLAG)
        p.color = if (destination) Color.parseColor("#26264a") else color(stop.id)
        if (dim) p.alpha = 110
        c.drawCircle(size / 2f, size / 2f, size / 2f, p)
        p.alpha = 255
        if (destination) { // a target ring: no font needed
            p.color = Color.WHITE
            p.style = Paint.Style.STROKE
            p.strokeWidth = size * 0.07f
            c.drawCircle(size / 2f, size / 2f, size * 0.24f, p)
            p.style = Paint.Style.FILL
            c.drawCircle(size / 2f, size / 2f, size * 0.1f, p)
        } else {
            p.color = Color.parseColor("#1a1a38")
            p.typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            p.textSize = size * 0.52f
            p.textAlign = Paint.Align.CENTER
            c.drawText(stop.name.trim().take(1).uppercase().ifEmpty { "?" }, size / 2f, size / 2f - (p.descent() + p.ascent()) / 2f, p)
        }
        bmp
    }
    /** The Waze-style blue face (or a map pin for Google Maps) for the "Go with" row. */
    fun nav(gmaps: Boolean, size: Int): Bitmap = cache.getOrPut("nav/$gmaps/$size") {
        val bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
        val c = Canvas(bmp)
        val p = Paint(Paint.ANTI_ALIAS_FLAG)
        val u = size / 96f
        p.color = Color.parseColor(if (gmaps) "#4285f4" else "#33ccff")
        c.drawCircle(size / 2f, size / 2f, size / 2f, p)
        p.color = Color.WHITE
        if (gmaps) {
            c.drawCircle(48 * u, 40 * u, 17 * u, p)
            val path = android.graphics.Path(); path.moveTo(31 * u, 46 * u); path.lineTo(48 * u, 78 * u); path.lineTo(65 * u, 46 * u); path.close(); c.drawPath(path, p)
            p.color = Color.parseColor("#4285f4"); c.drawCircle(48 * u, 40 * u, 7 * u, p)
        } else {
            c.drawOval(22 * u, 24 * u, 74 * u, 68 * u, p)
            p.color = Color.parseColor("#1a1a38")
            c.drawCircle(38 * u, 42 * u, 4.5f * u, p); c.drawCircle(58 * u, 42 * u, 4.5f * u, p)
            p.style = Paint.Style.STROKE; p.strokeWidth = 3.5f * u; p.strokeCap = Paint.Cap.ROUND
            c.drawArc(36 * u, 40 * u, 60 * u, 58 * u, 20f, 140f, false, p)
        }
        bmp
    }
}
