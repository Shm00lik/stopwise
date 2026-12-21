package il.stopwise.car

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.DashPathEffect
import android.graphics.Paint
import android.graphics.Typeface
import kotlin.math.cos
import kotlin.math.max

/** A drawn sketch of the trip (no map tiles, so it works offline): stops in order, joined by a line, the next one big and ringed. */
object RouteArt {
    fun of(p: Progress, size: Int): Bitmap {
        val stops = p.trip.stops
        val bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
        val c = Canvas(bmp)
        val paint = Paint(Paint.ANTI_ALIAS_FLAG)
        paint.color = Color.parseColor("#1b1c33")
        c.drawRoundRect(0f, 0f, size.toFloat(), size.toFloat(), size * 0.08f, size * 0.08f, paint)

        // project lon/lat to the square, keep the aspect ratio
        val k = cos(Math.toRadians(stops.map { it.lat }.average()))
        val xs = stops.map { it.lon * k }
        val ys = stops.map { -it.lat }
        val span = max(max(xs.max() - xs.min(), ys.max() - ys.min()), 1e-6)
        val pad = size * 0.17f
        val scale = (size - 2 * pad) / span
        val ox = (size - (xs.max() - xs.min()) * scale).toFloat() / 2f
        val oy = (size - (ys.max() - ys.min()) * scale).toFloat() / 2f
        val pts = stops.indices.map { i -> Pair(ox + ((xs[i] - xs.min()) * scale).toFloat(), oy + ((ys[i] - ys.min()) * scale).toFloat()) }

        paint.style = Paint.Style.STROKE
        paint.strokeCap = Paint.Cap.ROUND
        paint.strokeWidth = size * 0.022f
        for (i in 1 until stops.size) {
            val passed = i < p.step
            paint.color = if (passed) Color.parseColor("#55597f") else Color.parseColor("#e8e8ff")
            paint.pathEffect = if (passed) DashPathEffect(floatArrayOf(size * 0.03f, size * 0.03f), 0f) else null
            c.drawLine(pts[i - 1].first, pts[i - 1].second, pts[i].first, pts[i].second, paint)
        }
        paint.pathEffect = null
        paint.style = Paint.Style.FILL

        stops.forEachIndexed { i, s ->
            val (x, y) = pts[i]
            val next = i == p.step
            val passed = i < p.step
            val r = size * if (next) 0.105f else 0.075f
            if (next) { paint.color = Color.WHITE; c.drawCircle(x, y, r + size * 0.018f, paint) }
            val dest = i == stops.size - 1
            paint.color = when { dest -> Color.parseColor("#26264a"); i == 0 -> Color.parseColor("#8d90b8"); else -> Avatar.color(s.id) }
            if (passed) paint.alpha = 110
            c.drawCircle(x, y, r, paint)
            paint.alpha = 255
            if (dest) {
                paint.color = Color.WHITE; paint.style = Paint.Style.STROKE; paint.strokeWidth = r * 0.22f
                c.drawCircle(x, y, r * 0.5f, paint); paint.style = Paint.Style.FILL; c.drawCircle(x, y, r * 0.22f, paint)
            } else if (i > 0) {
                paint.color = Color.parseColor("#1a1a38"); paint.typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
                paint.textSize = r * 1.1f; paint.textAlign = Paint.Align.CENTER
                c.drawText(s.name.trim().take(1).uppercase().ifEmpty { "?" }, x, y - (paint.descent() + paint.ascent()) / 2f, paint)
            }
        }
        return bmp
    }
}
