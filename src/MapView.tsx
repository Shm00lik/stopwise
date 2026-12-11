import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useEffect } from 'react'
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import type { LatLon } from './core/links'

/** label: 'start' | 'dest' | a stop number; none = a single place being edited. color + initial: a friend's face. name: shown on tap. */
type Pt = LatLon & { label?: string; color?: string; initial?: string; name?: string }

const PIN = '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd"><path d="M12 21.5c-1 0-7.5-6-7.5-11.5a7.5 7.5 0 0 1 15 0c0 5.5-6.5 11.5-7.5 11.5ZM12 7.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6Z"/></svg>'
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)

const pin = (p: Pt) => {
  const kind = p.label === 'start' || p.label === 'dest' ? p.label : ''
  const size = kind === 'start' ? 24 : kind === 'dest' ? 34 : 32
  const inner = kind === 'dest' ? PIN : kind === 'start' ? '' : esc(p.initial ?? p.label ?? '')
  const style = p.color ? ` style="background:${p.color}"` : ''
  return L.divIcon({ className: 'mk-wrap', html: `<div class="mk ${kind}"${style}>${inner}</div>`, iconSize: [size, size], iconAnchor: [size / 2, size / 2] })
}

function TapToMove({ onPick }: { onPick: (p: LatLon) => void }) {
  useMapEvents({ click: (e) => onPick({ lat: e.latlng.lat, lon: e.latlng.lng }) })
  return null
}

function Fit({ points, line, fitKey }: { points: Pt[]; line?: [number, number][]; fitKey: string }) {
  const map = useMap()
  const fit = () => {
    const all: [number, number][] = [...points.map((p) => [p.lat, p.lon] as [number, number]), ...(line ?? [])]
    if (all.length === 1) map.setView(all[0], 17)
    else if (all.length) map.fitBounds(all, { padding: [36, 36] })
  }
  useEffect(fit, [fitKey]) // refit only when the caller says the view should change, not on every drag
  useEffect(() => {
    // The card can get its size after the map mounts, and changes height when iOS hides its address bar on scroll:
    // reload tiles, and refit only until the user has touched the map, so their pan and zoom survive. jsdom has no ResizeObserver.
    if (typeof ResizeObserver === 'undefined') return
    const el = map.getContainer()
    let touched = false
    const touch = () => (touched = true)
    el.addEventListener('pointerdown', touch)
    const ro = new ResizeObserver(() => {
      map.invalidateSize()
      if (!touched) fit()
    })
    ro.observe(el)
    return () => {
      ro.disconnect()
      el.removeEventListener('pointerdown', touch)
    }
  }, [fitKey])
  return null
}

export function MapView({
  points,
  line,
  onDrag,
  fitKey = JSON.stringify(points),
  className = 'map',
}: {
  points: Pt[]
  line?: [number, number][]
  onDrag?: (p: LatLon) => void
  fitKey?: string
  className?: string
}) {
  return (
    // Leaflet's controls assume LTR; keep the map itself LTR inside the RTL page.
    <div className={className} dir="ltr">
      <MapContainer center={[32.08, 34.78]} zoom={13} zoomControl={false} style={{ height: '100%' }}>
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          maxZoom={19}
        />
        {line && <Polyline positions={line} pathOptions={{ color: '#17182e', weight: 10, opacity: 0.9 }} />}
        {line && <Polyline positions={line} pathOptions={{ color: '#ffffff', weight: 5 }} />}
        {onDrag && <TapToMove onPick={onDrag} />}
        {points.map((p, i) => (
          <Marker
            key={i}
            position={[p.lat, p.lon]}
            icon={pin(p)}
            draggable={!!onDrag}
            eventHandlers={onDrag && { dragend: (e) => onDrag({ lat: e.target.getLatLng().lat, lon: e.target.getLatLng().lng }) }}
          >
            {p.name && (
              <Popup closeButton={false} offset={[0, -12]}>
                <span dir="auto">{p.name}</span>
              </Popup>
            )}
          </Marker>
        ))}
        <Fit points={points} line={line} fitKey={fitKey} />
      </MapContainer>
    </div>
  )
}
