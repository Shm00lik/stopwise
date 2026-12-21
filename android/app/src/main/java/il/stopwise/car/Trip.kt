package il.stopwise.car

import org.json.JSONObject

data class Stop(val id: String, val name: String, val address: String, val phone: String, val lat: Double, val lon: Double, val eta: Long)

/** The trip sent by the web app (see src/core/car.ts, v = 1): stops[0] is the start, the last stop the destination. */
data class Trip(val nav: String, val fromHere: Boolean, val stops: List<Stop>) {
    companion object {
        /** Returns null for anything that is not a usable v1 trip. */
        fun parse(json: String?): Trip? {
            if (json == null) return null
            return try {
            val o = JSONObject(json)
            if (o.getInt("v") != 1) return null
            val arr = o.getJSONArray("stops")
            val stops = (0 until arr.length()).map {
                val s = arr.getJSONObject(it)
                Stop(s.optString("id", s.getString("name")), s.getString("name"), s.optString("address"), s.optString("phone"), s.getDouble("lat"), s.getDouble("lon"), s.getLong("eta"))
            }
            if (stops.size < 2) null else Trip(o.optString("nav", "waze"), o.optBoolean("fromHere"), stops)
        } catch (e: Exception) {
            null
        }
        }
    }
}

/** Where we are in the trip. step = index of the next stop to drive to (1 = first pickup); step == stops.size means finished. */
class Progress(val trip: Trip, val step: Int) {
    val done get() = step >= trip.stops.size
    val current get() = if (done) null else trip.stops[step]
    val isDestination get() = step == trip.stops.size - 1
    /** Names of what comes after the current stop. */
    val then get() = if (done) emptyList() else trip.stops.drop(step + 1).map { it.name }
    fun advance() = Progress(trip, minOf(step + 1, trip.stops.size))
    fun jump(to: Int) = Progress(trip, to.coerceIn(1, trip.stops.size - 1))
}
