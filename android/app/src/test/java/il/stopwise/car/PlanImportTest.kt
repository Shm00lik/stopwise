package il.stopwise.car

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class PlanImportTest {
    private val plan = """{"stops":[{"name":"Home","lat":32.0,"lon":34.7},{"id":"d","name":"Dana","lat":32.1,"lon":34.8,"phone":"050"},{"name":"Gym","lat":32.2,"lon":34.9}],
        "leave":1000,"times":[2000,3000],"step":1,"driving":true,"navApp":"gmaps"}"""

    @Test fun convertsToAParsableTrip() {
        val t = Trip.parse(PlanImport.tripJson(plan))!!
        assertEquals("gmaps", t.nav)
        assertEquals(listOf(1000L, 2000L, 3000L), t.stops.map { it.eta })
        assertEquals("d", t.stops[1].id)
        assertEquals("Home", t.stops[0].id)
    }

    @Test fun ignoresPlansNotDriving() = assertNull(PlanImport.tripJson(plan.replace("\"driving\":true", "\"driving\":false")))
    @Test fun endedWhenRemovedOrNotDriving() {
        assertEquals(true, PlanImport.ended(""))
        assertEquals(true, PlanImport.ended(plan.replace("\"driving\":true", "\"driving\":false")))
        assertEquals(false, PlanImport.ended(plan))
        assertEquals(false, PlanImport.ended("nope"))
    }

    @Test fun ignoresGarbage() = assertNull(PlanImport.tripJson("nope"))
}
