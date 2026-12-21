package il.stopwise.car

/** Same URLs as the web app's src/core/links.ts. Both apps get only the current stop. */
object Links {
    fun waze(s: Stop) = "https://waze.com/ul?ll=${s.lat},${s.lon}&navigate=yes"

    /** One destination, no waypoints: always the current stop. */
    fun gmaps(s: Stop) = "google.navigation:q=${s.lat},${s.lon}&mode=d"

    fun tel(phone: String) = "tel:" + phone.filter { it.isDigit() || it == '+' }
}
