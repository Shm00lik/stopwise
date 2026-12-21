package il.stopwise.car

import org.junit.Assert.*
import org.junit.Test

class TripTest {
    // exactly what src/core/car.ts produces
    private val json = """{"v":1,"nav":"gmaps","fromHere":false,"stops":[
      {"name":"Home","address":"","phone":"","lat":32.08,"lon":34.78,"eta":1000},
      {"id":"dana","name":"Dana; D=1","address":"Dizengoff 50","phone":"050-1234567","lat":32.09,"lon":34.78,"eta":2000},
      {"name":"Avi","address":"","phone":"","lat":32.1,"lon":34.79,"eta":3000},
      {"name":"Gym","address":"","phone":"","lat":32.11,"lon":34.8,"eta":4000}]}"""

    @Test fun parsesTheWebAppPayload() {
        val t = Trip.parse(json)!!
        assertEquals("gmaps", t.nav)
        assertEquals(listOf("Home", "Dana; D=1", "Avi", "Gym"), t.stops.map { it.name })
        assertEquals("050-1234567", t.stops[1].phone)
        assertEquals("dana", t.stops[1].id)
        assertEquals("Avi", t.stops[2].id) // no id sent: falls back to the name, like the web app
    }

    @Test fun rejectsGarbageWrongVersionAndTooFewStops() {
        assertNull(Trip.parse(null))
        assertNull(Trip.parse("nope"))
        assertNull(Trip.parse("""{"v":2,"stops":[]}"""))
        assertNull(Trip.parse("""{"v":1,"stops":[{"name":"a","lat":1,"lon":1,"eta":1}]}"""))
    }

    @Test fun pickedUpAdvancesThroughThePickupsToTheDestinationThenFinishes() {
        var p = Progress(Trip.parse(json)!!, 1)
        assertEquals("Dana; D=1", p.current!!.name)
        assertEquals(listOf("Avi", "Gym"), p.then)
        p = p.advance()
        assertEquals("Avi", p.current!!.name)
        p = p.advance()
        assertTrue(p.isDestination)
        assertEquals(emptyList<String>(), p.then)
        p = p.advance()
        assertTrue(p.done); assertNull(p.current)
        assertTrue(p.advance().done) // never runs past the end
    }

    @Test fun jumpStaysOnARealStop() {
        val p = Progress(Trip.parse(json)!!, 1)
        assertEquals(1, p.jump(0).step)
        assertEquals(3, p.jump(99).step)
    }

    @Test fun linksMatchTheWebApp() {
        val stops = Trip.parse(json)!!.stops.drop(1)
        assertEquals("https://waze.com/ul?ll=32.09,34.78&navigate=yes", Links.waze(stops[0]))
        assertEquals("https://www.google.com/maps/dir/?api=1&destination=32.11,34.8&waypoints=32.09,34.78%7C32.1,34.79&travelmode=driving", Links.gmaps(stops))
        assertEquals("tel:0501234567", Links.tel("050-123 4567"))
    }
}
