package il.stopwise.car

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class TileMathTest {
    @Test fun knownTile() { // Tel Aviv at zoom 10 is tile 610/415 (hand-computed)
        assertEquals(610, TileMath.x(34.78, 10).toInt())
        assertEquals(415, TileMath.y(32.08, 10).toInt())
    }

    @Test fun cityTripNeedsFewTiles() {
        val r = TileMath.regionFor(listOf(32.0668 to 34.7706, 32.0777 to 34.7745, 32.0845 to 34.8125, 32.0955 to 34.7898))!!
        assertTrue(r.tiles.size <= 4)
        assertTrue(r.z in 12..15)
    }

    @Test fun countrySizedTripFallsBackToSketch() = assertNull(TileMath.regionFor(listOf(29.5 to 34.9, 33.2 to 35.5, 31.0 to 34.3)))
}
