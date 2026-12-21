package il.stopwise.car

import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.ln
import kotlin.math.max
import kotlin.math.min
import kotlin.math.tan

/** Slippy-map tile maths (same tiles as the web app's OpenStreetMap layer). */
object TileMath {
    /** The square window of the map to draw: zoom, top-left in fractional tile units, side in tile units. */
    data class Region(val z: Int, val left: Double, val top: Double, val side: Double) {
        val tiles: List<Pair<Int, Int>>
            get() = (Math.floor(left).toInt()..Math.floor(left + side).toInt()).flatMap { x -> (Math.floor(top).toInt()..Math.floor(top + side).toInt()).map { y -> x to y } }
    }

    fun x(lon: Double, z: Int) = (lon + 180) / 360 * (1 shl z)
    fun y(lat: Double, z: Int): Double {
        val r = Math.toRadians(lat)
        return (1 - ln(tan(r) + 1 / cos(r)) / PI) / 2 * (1 shl z)
    }

    /** Highest zoom (at most 16) at which a square around the points fits in at most 2x2 tiles; null if the trip is too wide (then the caller draws the sketch). */
    fun regionFor(points: List<Pair<Double, Double>>): Region? { // (lat, lon)
        for (z in 16 downTo 8) {
            val xs = points.map { x(it.second, z) }
            val ys = points.map { y(it.first, z) }
            val side = max(xs.max() - xs.min(), ys.max() - ys.min()) * 1.35 + 0.05
            val cx = (xs.max() + xs.min()) / 2
            val cy = (ys.max() + ys.min()) / 2
            val r = Region(z, cx - side / 2, cy - side / 2, side)
            if (r.tiles.size <= 4 && min(side, 2.0) == side) return r
        }
        return null
    }
}
