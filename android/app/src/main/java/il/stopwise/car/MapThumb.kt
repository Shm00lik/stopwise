package il.stopwise.car

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ColorMatrix
import android.graphics.ColorMatrixColorFilter
import android.graphics.Paint
import android.graphics.Typeface
import java.io.File
import java.net.HttpURLConnection
import java.net.URL

/**
 * Static map picture of the trip for the car's home row: the (at most 4) OpenStreetMap tiles around the route,
 * dimmed like the web app's dark map, with the route and the stops drawn on top. Tiles and the picture are cached on disk.
 * Returns null when offline / failing, and the caller shows the drawn sketch instead.
 */
object MapThumb {
    private const val SIZE = 256
    private const val UA = "Stopwise/1.0 (Android car app; https://github.com/Shm00lik/stopwise)" // tile.openstreetmap.org asks for an identifying agent

    /** Blocking (network): call off the main thread. */
    fun load(c: Context, trip: Trip): Bitmap? {
        val key = trip.stops.joinToString("|") { "%.5f,%.5f".format(it.lat, it.lon) }.hashCode()
        val file = File(c.cacheDir, "map_$key.png")
        if (file.exists()) BitmapFactory.decodeFile(file.path)?.let { return it }
        val bmp = try { render(c, trip) } catch (e: Exception) { null } ?: return null
        file.outputStream().use { bmp.compress(Bitmap.CompressFormat.PNG, 100, it) }
        return bmp
    }

    private fun render(c: Context, trip: Trip): Bitmap? {
        val region = TileMath.regionFor(trip.stops.map { it.lat to it.lon }) ?: return null
        val bmp = Bitmap.createBitmap(SIZE, SIZE, Bitmap.Config.ARGB_8888)
        val cv = Canvas(bmp)
        val k = SIZE / (region.side * 256).toFloat() // output px per tile px
        // dim and invert the light tiles, like the web app's CSS filter on the map
        val dark = Paint(Paint.FILTER_BITMAP_FLAG).apply {
            colorFilter = ColorMatrixColorFilter(ColorMatrix(floatArrayOf(-0.7f, 0f, 0f, 0f, 180f, 0f, -0.7f, 0f, 0f, 185f, 0f, 0f, -0.7f, 0f, 200f, 0f, 0f, 0f, 1f, 0f)))
        }
        cv.drawColor(Color.parseColor("#17182e"))
        for ((tx, ty) in region.tiles) {
            val t = tile(c, region.z, tx, ty) ?: return null
            val l = ((tx - region.left) * 256 * k).toFloat()
            val tp = ((ty - region.top) * 256 * k).toFloat()
            cv.drawBitmap(t, null, android.graphics.RectF(l, tp, l + 256 * k, tp + 256 * k), dark)
        }
        val pts = trip.stops.map { ((TileMath.x(it.lon, region.z) - region.left) * 256 * k).toFloat() to ((TileMath.y(it.lat, region.z) - region.top) * 256 * k).toFloat() }
        val p = Paint(Paint.ANTI_ALIAS_FLAG)
        p.style = Paint.Style.STROKE; p.strokeCap = Paint.Cap.ROUND; p.strokeWidth = 6f; p.color = Color.WHITE
        for (i in 1 until pts.size) cv.drawLine(pts[i - 1].first, pts[i - 1].second, pts[i].first, pts[i].second, p)
        p.style = Paint.Style.FILL
        trip.stops.forEachIndexed { i, s ->
            val (x, y) = pts[i]
            val dest = i == trip.stops.size - 1
            p.color = Color.WHITE; cv.drawCircle(x, y, 15f, p)
            p.color = when { dest -> Color.parseColor("#26264a"); i == 0 -> Color.parseColor("#8d90b8"); else -> Avatar.color(s.id) }
            cv.drawCircle(x, y, 12f, p)
            if (i > 0 && !dest) {
                p.color = Color.parseColor("#1a1a38"); p.typeface = Typeface.DEFAULT_BOLD; p.textSize = 15f; p.textAlign = Paint.Align.CENTER
                cv.drawText(s.name.trim().take(1).uppercase(), x, y - (p.descent() + p.ascent()) / 2f, p)
            } else if (dest) { p.color = Color.WHITE; cv.drawCircle(x, y, 4.5f, p) }
        }
        p.typeface = Typeface.DEFAULT; p.textSize = 10f; p.textAlign = Paint.Align.RIGHT
        val label = "© OpenStreetMap"
        p.color = Color.argb(170, 23, 24, 46); cv.drawRect(SIZE - p.measureText(label) - 8f, SIZE - 15f, SIZE.toFloat(), SIZE.toFloat(), p)
        p.color = Color.WHITE; cv.drawText(label, SIZE - 4f, SIZE - 4f, p)
        return bmp
    }

    private fun tile(c: Context, z: Int, x: Int, y: Int): Bitmap? {
        val dir = File(c.cacheDir, "tiles").apply { mkdirs() }
        val f = File(dir, "${z}_${x}_$y.png")
        if (f.exists()) BitmapFactory.decodeFile(f.path)?.let { return it }
        val conn = URL("https://tile.openstreetmap.org/$z/$x/$y.png").openConnection() as HttpURLConnection
        conn.connectTimeout = 6000; conn.readTimeout = 6000
        conn.setRequestProperty("User-Agent", UA)
        return try {
            if (conn.responseCode != 200) return null
            val bytes = conn.inputStream.use { it.readBytes() }
            f.writeBytes(bytes)
            BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
        } finally { conn.disconnect() }
    }
}
