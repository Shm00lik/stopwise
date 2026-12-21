import type { Plan } from './store'

export const CAR_PACKAGE = 'il.stopwise.car'

/** What the Android car app receives; bump v when the shape changes. */
export function carPayload(plan: Plan) {
  return {
    v: 1,
    nav: plan.navApp ?? 'waze',
    fromHere: !!plan.fromHere,
    stops: plan.stops.map((s, i) => ({
      id: s.id ?? s.name, // same key the web app colours the friend by
      name: s.name,
      address: s.address ?? '',
      phone: s.phone ?? '',
      lat: s.lat,
      lon: s.lon,
      eta: i === 0 ? plan.leave : plan.times[i - 1],
    })),
  }
}

/** Android intent URL for the car app's hidden receiver. The fallback is a hash-only change of this page, so without the app nothing reloads or errors. */
export function carIntentUrl(plan: Plan, here: string) {
  const fallback = encodeURIComponent(here.split('#')[0] + '#no-car-app')
  return `intent://trip#Intent;scheme=stopwise;package=${CAR_PACKAGE};S.trip=${encodeURIComponent(JSON.stringify(carPayload(plan)))};S.browser_fallback_url=${fallback};end`
}

/** Hands the trip to the car app on this phone. Android only; a no-op elsewhere (iPhone, desktop). */
export function sendToCar(plan: Plan) {
  if (!/Android/i.test(navigator.userAgent)) return
  window.location.replace(carIntentUrl(plan, window.location.href))
}
