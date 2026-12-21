package il.stopwise.car

/** Same URLs as the web app's src/core/links.ts. Waze has no waypoints, so it gets the next stop only. */
object Links {
    fun waze(s: Stop) = "https://waze.com/ul?ll=${s.lat},${s.lon}&navigate=yes"

    fun gmaps(stops: List<Stop>): String {
        val via = stops.dropLast(1)
        val d = stops.last()
        return "https://www.google.com/maps/dir/?api=1&destination=${d.lat},${d.lon}" +
            (if (via.isEmpty()) "" else "&waypoints=" + via.joinToString("%7C") { "${it.lat},${it.lon}" }) +
            "&travelmode=driving"
    }

    fun tel(phone: String) = "tel:" + phone.filter { it.isDigit() || it == '+' }
}
