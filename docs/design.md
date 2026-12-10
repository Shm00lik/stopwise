# Stopwise: design

A personal PWA for planning a drive with several pickups. Date: 2026-12-06.

## Intent
When driving friends somewhere, the owner guesses the pickup order and departure time and often gets it wrong. Stopwise computes the truly best order and the expected times, always leaving now, then hands each leg to Waze or Google Maps. Single user, on an iPhone, used inside one city in Israel.

## Goals
- Save places once (name and address, located on a map). Edit, search and reorder them.
- Plan a trip in under 30 seconds: start (default: current location), the pickups, and a destination. Always leave now; there is no planning for a later departure (owner decision, 2026-12-07).
- An exactly optimal pickup order (minimum total drive time to the destination), not nearest-first.
- Show the plan: a map with the route and numbered stops, the time at each stop, the total drive time, and the arrival time.
- Drive mode moves on to the next stop automatically when GPS shows you reached the current one (within 100 m), and tries to open your last-used navigation app to the next stop. This only works while Stopwise is on screen: iOS freezes background web apps, so it can't detect arrival while Waze is in front. Arrival detection in the background needs the future native iOS app.
- Drive mode: step through the stops, and open the next stop in Waze or Google Maps with one tap, or the whole route in Google Maps.
- Installable on iPhone, Hebrew (RTL) and English, data only on the device, JSON export and import.

## Non-goals (now)
- No traffic adjustment, waiting time at stops or multiplier: the owner's decision (one city, and the same wait at every stop doesn't change the order).
- No hosting setup yet (deferred by the owner).
- No accounts, sync, sharing or backend.
- Later, not now: saved recurring trips, and an iOS app with Live Activities. These are only kept unblocked.

## Anti-goals
- Any API key, sign-up or paid service.
- Breaking the free services' usage rules (Nominatim forbids search-as-you-type; tile and routing servers are for light use only).
- Slow planning: more taps than pick start, pickups and destination, then Plan.

## Constraints
- Free public services with no account. They can be slow or down, so every call has a timeout and shows a clear error message.
- TypeScript and React.
- iPhone Safari as an installed web app (a home-screen PWA).

## Approaches considered
1. **Fully on the phone, using public OpenStreetMap services (chosen).** The app is static files. Routing comes from OSRM (FOSSGIS), address search from Photon, and the map from Leaflet with OpenStreetMap tiles. It's free and private, but depends on volunteer-run servers.
2. **Let OSRM's `/trip` choose the order.** It's simpler, but it uses a rule of thumb that isn't guaranteed to be optimal. Rejected because the owner wants the true optimum.
3. **Run your own routing server (OSRM or Valhalla with Israel data).** It's reliable, but it needs a server, which means hosting cost and upkeep. Rejected because hosting must be free and static.

## Design

### Stack
Vite, React and TypeScript. `vite-plugin-pwa` for the manifest and service worker. `react-leaflet` with Leaflet for the map. Vitest for logic tests. No state library or router; the screens are switched with React state.

### Data (localStorage, JSON)
```ts
type Place = { id: string; name: string; address: string; lat: number; lon: number };
// places: Place[] - array order is the user's chosen order
type Trip = { startId: string | 'here'; pickupIds: string[]; destId: string; rules?: Rule[] };
type Rule = { kind: 'first' | 'notFirst' | 'last' | 'notLast' | 'before'; a: string; b?: string }; // "A after B" is stored as "B before A"
type Plan = { trip: Trip; order: string[]; legs: { durationS: number; distanceM: number }[];
              geometry: [number, number][]; createdAt: number; step: number };
```
- `stopwise.places`, `stopwise.lastTrip` (prefills the next plan), and `stopwise.activePlan`.
- The active plan, including the current step, is saved so drive mode survives iOS closing the PWA after switching to Waze.
- Export and import: one JSON file `{ version: 1, places }`. Import replaces everything after a confirmation dialog.
- `Trip` is plain data, so saved recurring trips can later be a named `Trip[]`.

### Services
| Need | Service | Notes |
|---|---|---|
| Duration matrix | `https://routing.openstreetmap.de/routed-car/table/v1/driving/{coords}?annotations=duration,distance` | One call per plan. Fallback: `router.project-osrm.org`. 10 s timeout. |
| Route line | Same host, `/route/v1/driving/{ordered coords}?overview=full&geometries=geojson` | One call after choosing the order. |
| Address search | `https://photon.komoot.io/api/?q=…&lat=…&lon=…&limit=5` | Typed searches wait 400 ms before sending. Results are biased to the current location. Hebrew works through OpenStreetMap's local names. |
| Map tiles | `https://tile.openstreetmap.org/{z}/{x}/{y}.png` with attribution | Browser caching only. No downloading map areas ahead of time. |
| Current location | `navigator.geolocation` | If denied, the start falls back to choosing a saved place. |

Adding a place: search, pick a result, and fine-tune the pin by dragging, because OpenStreetMap lacks many Israeli house numbers. Address search is used only when adding or editing a place. Planning uses the saved coordinates.

### Optimizer (pure TS module, `src/core/optimize.ts`)
- Input: an n×n duration matrix, with index 0 = start, 1..k = pickups, and the last index = destination.
- Try every order of the pickups (k ≤ 8, which is 40,320 orders and instant). Total = start → p1 → … → pk → destination. Keep the minimum; ties go to the shorter distance.
- Trip rules (owner request, 2026-12-10): an order that breaks a rule is skipped, so the result is the fastest order among those that obey every rule. Rules about someone not picked up are dropped. If no order obeys them all, planning says so instead of breaking one.
- Limit: at most 8 pickups (more people than fit in a car).
- Has no React or browser dependencies, so it can be reused or ported later (for example to a Swift app).

### Times
- Leave = now. Stop times = now + the cumulative leg durations (no waiting at stops).
- Start driving shifts every time to the moment you press it. Arriving at a stop (automatically or with Next) shifts that stop and all later stops to real time.
- Arrival = a GPS fix within 100 m with accuracy ≤ 100 m. After advancing, arrivals are ignored for 60 s, so two pickups in one building aren't both skipped. A Wake Lock keeps the screen on in drive mode.
- Shown in 24-hour local time.

### Screens
1. **Places**: a searchable list, drag to reorder, add or edit (name, address search, map pin), delete, export and import.
2. **Plan**: start (current location chip or a place), pickups (multi-select with search, prefilled from the last trip), trip rules (shown once there are 2+ pickups: who, rule, and whom for before/after), destination, and a **Plan** button.
3. **Result**: a map with the route and numbered markers, a list of stops with times, the total, the arrival time, **Start driving**, and **Open whole route in Google Maps**.
4. **Drive**: the current stop in large type, **Waze** and **Google Maps** buttons, **Next stop** (also automatic on arrival), and **End**.

### Navigation links (iPhone)
- Waze: `https://waze.com/ul?ll={lat},{lon}&navigate=yes`
- Google Maps: `https://www.google.com/maps/dir/?api=1&destination=…&waypoints=…&travelmode=driving` (up to 9 waypoints). This is an https universal link: iOS opens the app if it's installed. The `comgooglemaps://` scheme was dropped because it errors when the app is missing, and a delayed web fallback gets blocked as a popup.
- The whole route starts from the current location when the trip started from current location; otherwise from the start place.
- Which link style reliably opens the app from an installed web app on iOS has to be checked on the real phone.

### Hebrew and English
- Two small dictionary objects (`he`, `en`) and a `t()` helper. No i18n library.
- `<html dir lang>` is set from the chosen language. The default comes from `navigator.language`, with a toggle in Places.
- CSS uses logical properties (`margin-inline-start` and so on), so RTL needs no separate styles.

### Caching and failures
- The service worker caches the app's own files, so the app opens offline. Saved places work offline. Planning needs the network, and says so.
- Messages: "Routing server didn't respond, try again" (after trying the primary and fallback servers), "No route found between X and Y", "Location permission denied, pick a start place."
- A plan request with the same coordinates within 10 minutes reuses the previous result, kept in memory.

### Tests
Vitest covering the optimizer (beats nearest-first on a hand-made matrix where greedy loses, and handles 0 and 1 pickups), leave-time math, and the link builders.

## Left to the builder
Visual styling, icons, the exact layout, and the drag-to-reorder method (pointer events, no library unless it's needed).

## Known risks
- Testing on a real iPhone needs HTTPS. Until hosting exists, the options are dev mode with a self-signed certificate over the local network (Safari will warn) or desktop emulation only. Final iOS checks (install, current location, opening Waze and Google Maps) wait for hosting.
- The public routing and search servers have no uptime guarantee.

## Visual design (updated 2026-12-08: Apple / iOS style)
- **Dark by default.** iOS grouped backgrounds: black (`#000`) behind `#1c1c1e` cards in dark mode, and `#f2f2f7` behind white cards in light mode. A light theme is available under Places → Settings, and the choice is saved as `stopwise.theme`. On the map, the dark theme gets its colours from a CSS filter on the OSM tiles, so no extra tile service is needed.
- **iOS system colours and components:**
  - systemBlue (`#0a84ff` dark, `#007aff` light) for the route, stops, selected pickups and the main action.
  - systemRed for the destination flag; switches are green when on.
  - Inset grouped lists with hairline separators, large 34px titles, and small uppercase section headers.
  - A translucent blurred tab bar, which turns solid under Reduce Transparency.
  - Press feedback on touch-down.
- **Result map** (2026-12-10): a rounded card under the top edge, not edge to edge. With no pin to move, one finger scrolls the page instead of panning the map; pinch still zooms. The place editor's map still pans.
- **History:** the owner rejected yellow-on-black first, then graphite with a calm blue (both 2026-12-07).
- **Route rail.** The Plan form and the stop list are drawn as the route itself: a vertical line linking a start ring, numbered blue stops and a flag at the destination. Map markers use the same symbols.
- **Controls:** system font, iOS-style grouped lists, pickup chips, a switch, and our own SVG icons (no emoji). The main action sits above the tab bar.
- **Address search:** limited to Israel's bounding box. When the typed house number isn't in OpenStreetMap, the result is tagged "street", the typed address is kept, and a note asks you to tap the map on the house or use "Use my current location". Tapping the map moves the pin.
