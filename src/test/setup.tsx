// Shared by every Vitest file. UI tests opt into jsdom with `// @vitest-environment jsdom`.
import { afterEach, vi } from 'vitest'
import type { LatLon } from '../core/links'

// Leaflet can't render in jsdom: a stand-in shows the markers as text and a button for "tap the map".
// The real map is covered by the Playwright tests in e2e/.
vi.mock('../MapView', () => ({
  MapView: ({ points, line, onDrag }: { points: (LatLon & { label?: string })[]; line?: unknown[]; onDrag?: (p: LatLon) => void }) => (
    <div data-testid="map" data-line={line ? line.length : 0}>
      {points.map((p, i) => (
        <span key={i} data-testid="marker">
          {p.label ?? 'pin'}@{p.lat.toFixed(4)},{p.lon.toFixed(4)}
        </span>
      ))}
      {onDrag && (
        <button type="button" onClick={() => onDrag({ lat: 32.3, lon: 34.9 })}>
          tap map
        </button>
      )}
    </div>
  ),
}))

// Navigating away would end the test page: record the URL instead.
vi.mock('../core/links', async (orig) => ({ ...(await orig<typeof import('../core/links')>()), openNav: vi.fn() }))

afterEach(async () => {
  vi.clearAllMocks()
  vi.restoreAllMocks() // spies like window.confirm must not leak queued answers into the next test
  vi.unstubAllGlobals()
  vi.useRealTimers()
  if (typeof document !== 'undefined') {
    const { cleanup } = await import('@testing-library/react')
    cleanup()
    localStorage.clear()
    document.documentElement.removeAttribute('data-theme')
  }
})
