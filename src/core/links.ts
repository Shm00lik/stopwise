export type LatLon = { lat: number; lon: number }

const ll = (p: LatLon) => `${p.lat},${p.lon}`

export const wazeUrl = (p: LatLon) => `https://waze.com/ul?ll=${ll(p)}&navigate=yes`

/** https universal links: iOS opens the app if installed, otherwise the website. No custom schemes (they error when the app is missing). */
export const openNav = (url: string) => {
  window.location.href = url
}

/** origin null = current location. */
export function gmapsWebUrl(from: LatLon | null, stops: LatLon[]) {
  const via = stops.slice(0, -1)
  return (
    'https://www.google.com/maps/dir/?api=1' +
    (from ? `&origin=${ll(from)}` : '') +
    `&destination=${ll(stops[stops.length - 1])}` +
    (via.length ? `&waypoints=${via.map(ll).join('%7C')}` : '') +
    '&travelmode=driving'
  )
}
