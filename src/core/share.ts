import type { Place } from './types'

// A shared home travels in the link's #hash, so it never reaches the web server: [id, name, address, lat, lon, phone?] as JSON,
// UTF-8 then base64url, which keeps Hebrew short enough for a QR code a phone camera reads easily.
const KEY = 'add='

const b64 = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const unb64 = (s: string) => new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)))
const round = (n: number) => Math.round(n * 1e5) / 1e5 // about a metre

/** The link that opens Stopwise and offers to add this place. `base` is the app's own address. */
export const shareLink = (base: string, p: Place) =>
  base.split('#')[0] + '#' + KEY + b64(JSON.stringify([p.id, p.name, p.address, round(p.lat), round(p.lon), ...(p.phone ? [p.phone] : [])]))

/** What a phone number may hold: it ends up in a tel: link. */
export const PHONE = /^[\d +()-]{3,20}$/

/** The place in a share link (or just its hash), or null if it isn't one. Anything can arrive here: check it all. */
export function readShare(link: string): Place | null {
  const i = link.indexOf('#' + KEY)
  if (i < 0) return null
  try {
    const [id, name, address, lat, lon, phone] = JSON.parse(unb64(link.slice(i + 1 + KEY.length).trim()))
    const text = (s: unknown, max: number) => typeof s === 'string' && s.trim().length > 0 && s.length <= max
    if (!text(id, 64) || !text(name, 80) || !(address === '' || text(address, 200))) return null
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null
    if (phone !== undefined && !(typeof phone === 'string' && PHONE.test(phone))) return null
    return { id, name: name.trim(), address: address.trim(), lat, lon, ...(phone ? { phone } : {}) }
  } catch {
    return null
  }
}
