import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useEffect } from 'react'
import { MapContainer, Marker, Polyline, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import type { LatLon } from './core/links'

/** label: 'start' | 'dest' | a stop number; none = a single place being edited */
type Pt = LatLon & { label?: string }

const FLAG = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4M5 4h11l-2 4 2 4H5"/></svg>'

const pin = (label?: string) => {
  const kind = label === 'start' || label === 'dest' ? label : ''
  const size = kind === 'start' ? 24 : kind === 'dest' ? 34 : 30
  const inner = kind === 'dest' ? FLAG : kind === 'start' ? '' : (label ?? '')
  return L.divIcon({ className: 'mk-wrap', html: `<div class="mk ${kind}">${inner}</div>`, iconSize: [size, size], iconAnchor: [size / 2, size / 2] })
}

function TapToMove({ onPick }: { onPick: (p: LatLon) => void }) {
  useMapEvents({ click: (e) => onPick({ lat: e.latlng.lat, lon: e.latlng.lng }) })
  return null
}

function Fit({ points, line, fitKey }: { points: Pt[]; line?: [number, number][]; fitKey: string }) {
  const map = useMap()
  useEffect(() => {
    const all: [number, number][] = [...points.map((p) => [p.lat, p.lon] as [number, number]), ...(line ?? [])]
    if (all.length === 1) map.setView(all[0], 17)
    else if (all.length) map.fitBounds(all, { padding: [36, 36] })
  }, [fitKey]) // refit only when the caller says the view should change, not on every drag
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
      {/* Without a pin to move, one finger scrolls the page instead of panning the map; pinch still zooms. */}
      <MapContainer center={[32.08, 34.78]} zoom={13} zoomControl={false} dragging={!!onDrag} style={{ height: '100%' }}>
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          maxZoom={19}
        />
        {line && <Polyline positions={line} pathOptions={{ color: '#0050b3', weight: 9, opacity: 0.45 }} />}
        {line && <Polyline positions={line} pathOptions={{ color: '#0a84ff', weight: 6 }} />}
        {onDrag && <TapToMove onPick={onDrag} />}
        {points.map((p, i) => (
          <Marker
            key={i}
            position={[p.lat, p.lon]}
            icon={pin(p.label)}
            draggable={!!onDrag}
            eventHandlers={onDrag && { dragend: (e) => onDrag({ lat: e.target.getLatLng().lat, lon: e.target.getLatLng().lng }) }}
          />
        ))}
        <Fit points={points} line={line} fitKey={fitKey} />
      </MapContainer>
    </div>
  )
}
