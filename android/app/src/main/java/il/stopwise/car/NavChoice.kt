package il.stopwise.car

/** Which navigation app the car's Navigate button opens. */
object NavChoice {
    enum class App { WAZE, GMAPS }

    /** The web app's saved choice wins; otherwise Waze, but only when it is installed (else Google Maps). */
    fun pick(pref: String, wazeInstalled: Boolean) = if (pref == "gmaps" || !wazeInstalled) App.GMAPS else App.WAZE
}
