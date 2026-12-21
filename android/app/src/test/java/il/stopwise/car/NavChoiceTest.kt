package il.stopwise.car

import org.junit.Assert.assertEquals
import org.junit.Test

class NavChoiceTest {
    @Test fun wazeWhenInstalled() = assertEquals(NavChoice.App.WAZE, NavChoice.pick("waze", true))
    @Test fun mapsWhenWazeMissing() = assertEquals(NavChoice.App.GMAPS, NavChoice.pick("waze", false))
    @Test fun savedMapsChoiceWins() = assertEquals(NavChoice.App.GMAPS, NavChoice.pick("gmaps", true))
}
