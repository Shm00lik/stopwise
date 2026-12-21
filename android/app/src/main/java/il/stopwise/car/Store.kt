package il.stopwise.car

import android.content.Context

/** The trip and the step live in SharedPreferences so they survive the service being killed. */
object Store {
    private fun p(c: Context) = c.getSharedPreferences("trip", Context.MODE_PRIVATE)

    fun saveTrip(c: Context, json: String) = p(c).edit().putString("json", json).putInt("step", 1).apply()
    fun clear(c: Context) = p(c).edit().clear().apply()
    fun saveStep(c: Context, step: Int) = p(c).edit().putInt("step", step).apply()

    fun load(c: Context): Progress? {
        val trip = Trip.parse(p(c).getString("json", null)) ?: return null
        return Progress(trip, p(c).getInt("step", 1))
    }
}
