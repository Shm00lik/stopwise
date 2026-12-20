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
- Drive mode: step through the stops, and open the next stop in Waze or Google Maps with one tap.
- Installable on iPhone, Hebrew (RTL) and English, data only on the device.

## Non-goals (now)
- No traffic adjustment, waiting time at stops or multiplier: the owner's decision (one city, and the same wait at every stop doesn't change the order).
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
- `stopwise.places`, `stopwise.home` (your own home, a `Place` kept out of the list), `stopwise.lastTrip` (prefills the next plan), and `stopwise.activePlan`.
- The active plan, including the current step, is saved so drive mode survives iOS closing the PWA after switching to Waze.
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
- **Calling** (owner, 2026-12-19): a place may have a phone number (`Place.phone`, copied into `Stop.phone`). While driving to a stop with one (not the destination), a full-width green **להתקשר ל{name}** `tel:` button sits under the expected time. Arriving at such a stop doesn't advance silently: a full-screen prompt ("הגעת אל {name}", the friend's face, the number) offers a huge green call button and **בלי להתקשר · לעצירה הבאה**, and ignores more GPS fixes until you choose. It never times out. Not calling advances like the silent switch, opening the last-used nav app. Calling advances too, but opens the nav app only when Stopwise is visible again, after the phone app. Stops without a number behave as before. The rejected looks: a bottom sheet, and a phone badge on the friend's face ("not clear enough").
- Shown in 24-hour local time.

### Screens
1. **Places**: a **My home** card on top, then a searchable list, drag to reorder, add or edit (name, optional phone, address search, map pin), delete (confirmed in an iOS-style action sheet, not the browser's `confirm()`). The language switch sits in its header, next to +.
   - **My home** (2026-12-18): your own home, stored apart from the places. In Plan it is offered as **My home** in From and To (owner, 2026-12-19), never as a pickup. Its **Share** button opens a sheet with a QR code and **Send link** (the iOS share sheet, for WhatsApp). Both carry the same link.
   - **Share link** (`src/core/share.ts`): the app's address + `#add=` + base64url of the UTF-8 JSON `[id, name, address, lat, lon, phone?]`, the pin rounded to about a metre. The phone is there only when set (2026-12-19). Older 5-element links still read, and a phone other than 3–20 of `0-9 + - ( )` and spaces rejects the link. The hash never reaches the web server. The QR code is drawn on the phone by `uqr`, error correction H, so the house logo in the middle doesn't break it.
   - **The QR sheet moves like an iOS sheet** (2026-12-18, owner asked for Apple's motion principles): one critically damped spring (`src/core/spring.ts`, response 0.35 s) drives opening, closing and springing back, always from the sheet's live position and speed, so it can be grabbed mid-motion. The whole sheet drags (owner, 2026-12-18), not just the handle bar: a touch stays a tap until it moves 8 px, so the buttons still work, and a drag that began on a button doesn't press it. It tracks the finger 1:1 (the drag follows the pointer on the whole window, so a mouse let go off the sheet still ends it), rubber-bands when pulled up (stiffly, 60 px at most, with a shadow in the sheet's colour filling below it so no gap shows), and on release projects the flick like iOS scrolling: it closes if the projected stop is past a third of the sheet, carrying the finger's speed into the slide. The backdrop's opacity follows the sheet. With reduced motion it jumps instead of sliding.
   - **Opening a link** shows "Add {name}?" with the map and an editable name. It saves under the sharer's id, so scanning again updates the address instead of adding a copy. The hash is removed so a reload doesn't offer it again. Every field is checked: a broken link is ignored.
   - **iPhone:** the Camera opens links in Safari, which doesn't share storage with the installed home-screen app. In Safari (`navigator.standalone === false`) the screen offers **Copy link**. Pasting that link into the Places search in the installed app opens the same "Add" screen.
2. **Plan**: one route card (From, the friends picked so far with an "Auto order" tag, To), one-tap destination chips (My home, then the last destinations), a search box always above the friends grid, the friends grid (tap faces, prefilled from the last trip), a collapsed **Order rules** row (2+ pickups: who, rule, and whom for before/after) and a docked **Plan** button that says what is missing ("Pick a destination") and then how many friends ("Plan · 3 friends"). While a trip is running the screen shows a **Resume** banner on top and is titled "New trip".
3. **Result**: a map with the route and friend-coloured markers, a list of stops with times, the total, the arrival time, an **Edit trip** chip beside the headline and a docked **Start driving** ("let's go") button that just continues to Drive. There is no Waze / Google Maps choice here and no tab bar (there is none anywhere).
4. **Drive**: the current stop in large type, **Call {name}** when it has a phone, **Waze** and **Google Maps** buttons, **Picked up {name}** (also automatic on arrival, or after the call prompt), and **End**.

### Navigation links (iPhone)
- Waze: `https://waze.com/ul?ll={lat},{lon}&navigate=yes`
- Google Maps: `https://www.google.com/maps/dir/?api=1&destination=…&waypoints=…&travelmode=driving` (up to 9 waypoints). This is an https universal link: iOS opens the app if it's installed. The `comgooglemaps://` scheme was dropped because it errors when the app is missing, and a delayed web fallback gets blocked as a popup.
- Which link style reliably opens the app from an installed web app on iOS has to be checked on the real phone.

### Hebrew and English
- Two small dictionary objects (`he`, `en`) and a `t()` helper. No i18n library.
- `<html dir lang>` is set from the chosen language. The default comes from `navigator.language`, with a toggle in the Places header.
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
- Testing on a real iPhone needs HTTPS. The app is hosted on GitHub Pages (2026-12-14), built and published from `main`. Final iOS checks (install, current location, opening Waze and Google Maps) are still to do there.
- The public routing and search servers have no uptime guarantee.

## Visual design (2026-12-10: design D, "Friends")
- **Dark only.** Background `#17182e`, cards `#23254a`, raised `#2a2c55`, muted text `#9a9cc9`, white text. The main action is a white pill with `#17182e` ink. Danger is `#ff8a80`. The light theme and `stopwise.theme` were removed. On the map, the dark look comes from a CSS filter on the OSM tiles, so no extra tile service is needed.
- **Friends are the interface.** Each place gets a colour from a fixed 8-colour pastel palette (`src/core/friends.ts`), picked by hashing the place id, so it never changes and nothing extra is stored. A friend is a round face: their first letter in dark ink on that colour. Faces appear in the Plan grid, the stop list, the drive progress strip, the big drive face, the Places list and as map markers. Plans saved before stop ids existed fall back to hashing the name.
- **Type and shapes:** Fredoka (400/500/600, Hebrew subset included, bundled with `@fontsource/fredoka`, precached by the service worker) for everything. The first screen is drawn once the font is ready (at most 1 s), so the system font never flashes. Pills and circles everywhere. Inputs stay at 18px or more so iOS doesn't zoom.
- **Icons:** our own, chunky and rounded: 2.6 strokes or solid shapes with cut-outs, no emoji, no icon library (`src/icons.tsx`).
- **Screens:**
  - Plan: the title "Who are you picking up?", a "From" pill (native select), a 3-column grid of faces (selected = full colour with a white check, the start, destination or a full list = dimmed), with 2+ pickups a "Rules" list (each rule a solid round row with an x; below it a dashed "New rule" box holding pills for who / rule / whom and an "Add rule" button, so saved rules and the form never look alike), a "To" pill and a docked Plan pill (this is the older layout; see Flow polish below).
  - Result: "At {destination} by" with the arrival time in large type, chips for minutes, km and leaving now, a rounded map card, a timeline (avatar, name, then +minutes beside the time, so every row's numbers line up in one column; the start row says "Now" instead of a time) and the white "let's go" pill. The times stay "leaving now" while you look: every 10 s the departure and all ETAs move forward with the clock (owner, 2026-12-11).
  - Drive: a strip of avatars (done dimmed, current ringed, destination pin), a 170px face, "Picking up" and the name, an "Expected" chip, Waze and Google Maps pills, a big "Picked up {name}" pill in that friend's own colour (the last stop says "Done"), a "Then: {next} · time" line, a green "moves on when you arrive" status chip and, top corner, a ✕ that asks "End this trip?" before ending. Waze and Google Maps are two equal, 66px pills.
  - Place editor: a quiet Cancel and a white Save pill at the top, like the active tab (owner, 2026-12-18).
  - No tab bar (owner, 2026-12-20; replaces the floating pill): Plan is home, a round friends button in its header opens Places, and Places has a back arrow, a globe-only language button, "?" and +. The friends grid ends with a dashed "New friend" tile that opens the add-place form.
- **Map markers:** start is a white ring, a pickup is the friend's coloured face with their letter, the destination is a white pin. The route is a white line with a dark casing. Tapping a marker on the result map shows its name in a white pill bubble, one at a time; taps pass through the bubble to pins under it (owner, 2026-12-11).
- **Result map** (2026-12-10): a rounded card under the top edge, not edge to edge. One finger pans the map and two fingers zoom (owner, 2026-12-11; this replaces the 2026-12-10 one-finger page scroll). The map keeps the user's pan and zoom when the page scrolls: it refits the route only until it is first touched.
- **History:** the owner rejected yellow-on-black, then graphite with a calm blue (both 2026-12-07), then moved from the 2026-12-08 iOS look to design D.
- **Address search:** limited to Israel's bounding box. When the typed house number isn't in OpenStreetMap, the result is tagged "street", the typed address is kept, and a note asks you to tap the map on the house or use "Use my current location". Tapping the map moves the pin.

## Flow polish (owner, 2026-12-19; replaces parts of design D above)
Found by watching real users not "flow" through the app.
- **Plan** is one route card, not a form; the Plan tab always opens the form, and a running trip is a **Resume** banner on it.
- **Result** has one docked "let's go". The Waze / Google Maps choice happens in Drive only, and "Open whole route in Google Maps" was removed. No "why this order" chip (owner).
- **Drive**: "Picked up" is the coloured main action; Waze and Google Maps are bigger; End trip asks first.
- **Back gesture**: every screen change adds a browser-history step (`pushState` in `App.tsx`), so the iPhone edge swipe and the Android back gesture go to the previous screen. Back from Drive returns to Result and never ends the trip. Not yet checked on the real iPhone. Places' inner editor is not a history step.
- Recent destinations are kept in `stopwise.recentDests` (last 3 ids).
