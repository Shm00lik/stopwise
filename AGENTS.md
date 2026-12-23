# Stopwise: start here

Orientation for an agent joining this project. Read this first, then the two documents it points to.

## What it is
A personal PWA for one person (the owner) on an iPhone in Israel. You pick a start, up to 8 friends to pick up, and a destination. Stopwise finds the **exactly optimal** pickup order, shows the time at each stop, and hands each leg to Waze or Google Maps. Drive mode moves on to the next stop by itself when GPS shows you've arrived, first offering to call a friend who has a phone number.

- **Why it exists and who it's for:** [PRODUCT.md](PRODUCT.md)
- **How it works (data, services, optimizer, screens, links, failures):** [docs/design.md](docs/design.md)
- **Commands:** [README.md](README.md)

## Rules from the owner (don't reopen these)
- **Free, with no keys or accounts.** Use only public services: OSRM for routing, Photon for address search, OSM tiles. Respect their usage policies: no search-as-you-type against Nominatim, and light use only.
- **No backend.** The app is static files, and all data lives in `localStorage` on the phone.
- **Always leave now.** There is no planning for a later departure.
- **Exactly optimal order.** Brute force over every order, k ≤ 8. Never use a heuristic or OSRM `/trip`. Trip rules (first / not first / last / not last / before / after, 2026-12-10) only filter which orders count.
- **Hebrew (RTL) first, English second.** Every string goes in both dictionaries in `src/i18n.tsx`. Use CSS logical properties so RTL needs no separate styles.
- **Design D, "Friends"** (2026-12-10, replaces the 2026-12-08 Apple / iOS look): dark only, Fredoka type, round shapes, one colour per friend, no tab bar (Plan is home; a friends button opens Places; owner 2026-12-20). **Light mode was removed.** The owner rejected earlier looks: yellow-on-black, graphite with blue, and the iOS grouped-list style.
- **Everything runs in Docker**, never on the host: tests, builds and servers.
- **Mobile-first for iPhone Safari as an installed home-screen app.** Inputs must use ≥16px text, or iOS zooms in on focus. Respect safe-area insets.

## Code map
```
src/core/        pure TS, no React; each module has a *.test.ts next to it
  optimize.ts    bestOrder: brute-force pickup order over a duration matrix, skipping orders that break trip rules (obeys)
  plan.ts        planTrip: places → OSRM table → best order → route → Plan
  osrm.ts        table + route calls, primary host with fallback
  photon.ts      address search limited to Israel; missingNumber() flags hits without the typed house number
  net.ts         fetch with timeout → NetError
  store.ts       localStorage: places, last trip, active plan
  times.ts       stop times from leg durations; rebase when driving starts or a stop is reached
  geo.ts         distance, arrival check (100 m)
  friends.ts     friendColor(id): fixed 8-colour palette, picked by a hash of the place id
  links.ts       Waze and Google Maps URLs
  share.ts       my-home share link: place (with phone) ↔ #add=… (base64url JSON), validated on read; PHONE pattern
  spring.ts      critically damped spring, flick projection, rubber-band (the QR sheet's motion)
src/screens/     PlanForm, Result, Drive, Places, PlaceEditor, ShareHome (QR sheet), AddShared (a friend's link)
src/App.tsx      screens switched with React state, each change a history step so the phone back gesture works (no router)
src/MapView.tsx  Leaflet map, route line, divIcon markers, tap-to-move pin
src/i18n.tsx     he/en dictionaries + t()
src/icons.tsx    our own SVG icons (no emoji, no icon library)
src/samplePlaces.ts example places, only in VITE_SAMPLE_PLACES=1 builds
src/index.css    all styles; design tokens at the top
```

## The React Native app (`native/`, started 2026-12-22)
A real native rewrite of the UI for iPhone and Android (Expo SDK 58, expo-router, system tab bar, system maps), tested with **Expo Go**. It shares the website's pure logic: `native/` imports `../src/core/*`, `../src/strings.ts` (the he/en dictionaries) and `../src/iconPaths.ts` through the `@shared/*` alias, so the optimizer, OSRM, Photon, QR links and words exist once.
- Screens are `native/src/app/*` (expo-router files); `native/src/lib/state.tsx` holds the data (AsyncStorage, same keys as the website); `native/src/ui/*` are the shared pieces.
- **Hebrew/RTL** is done with the Yoga `direction` style on the root view (`dir` in state), not `I18nManager`, because Expo Go can't force RTL.
- Not a WebView, and no web components: any new feature goes in both apps' logic (shared) and the native screens.
- Commands: `docker compose run --rm native-check` (tsc); `docker compose up -d native-tunnel`, then start `native` with `EXPO_PACKAGER_PROXY_URL=<the trycloudflare URL>` (see README). Add packages with `docker compose run --rm native-install "npx expo install <pkg>"`.
- The Android Auto car app (separate branch) is custom Kotlin and cannot run in Expo Go: when it lands, the native app needs a development build (`expo prebuild` / EAS) instead of Expo Go.
- **Plan page (2026-12-22, owner feedback):** the Plan button sits in normal flow under the list (a Screen `footer`), never floating over friends. With the keyboard open the search field scrolls to the top and the footer hides; tapping a friend keeps the keyboard open. There are no recent-destination chips.
- **Result** shows the stops first, the map below. **Drive**'s stop strip is a timeline: circles joined by a line that fills as you progress.
- **First-run tour** (`ui/Tour.tsx`, `ui/Spot.tsx`) is an overlay on the real Plan page: four steps, one short line each, highlighting the start pill, destination pill, friends grid and Plan button (`<Spot id>` registers each target).
- **Contacts:** place editor has Choose from contacts (system picker via `expo-contacts/legacy`). Android needs READ_CONTACTS (asked with `PermissionsAndroid`; without it the app crashes after picking). Several numbers: the user picks one; none: a hint; denied: a hint.
- **Going more native (2026-12-23, owner feedback: only the tab bar felt native).** Plan is the sample: `(tabs)/(plan)/` is its own native Stack with a large title and the system search bar (`headerSearchBarOptions`); the main button is `ui/NativeButton.tsx` (`@expo/ui`: SwiftUI glass button on iPhone, Material 3 button on Android, with a fallback to the custom button). `@expo/ui` runs in Expo Go SDK 58. The whole app followed (2026-12-23, owner asked for a remake): both tabs are native Stacks with large titles; search is the system search bar; start/destination/rule choices open a system form sheet (`app/pick.tsx`, fed by `lib/picker.ts`); lists are inset grouped lists (`ui/List.tsx`: `Group`, `Row`) with platform radii and text roles from `lib/theme.ts` (`R`, `T`); buttons are `NativeButton` in four kinds (primary, tonal, text, destructive); Places rows use press-and-hold for edit/move/delete (iOS action sheet, Android dialog) instead of arrow buttons. The Drive screen keeps its big custom buttons on purpose (large targets while driving).

## Running
```
docker compose run --rm --build test     # vitest
docker compose run --rm --build build    # tsc + vite build
docker compose up --build -d preview     # http://localhost:4173
docker compose run --rm pwa-check        # service worker + offline, needs preview
docker compose run --rm icons            # public/logo.svg → icon-192/512.png
docker compose run --rm e2e              # Playwright user flows (iPhone WebKit + Android Chromium), needs preview
docker compose up -d tunnel              # temporary public https link to the local build: ONLY when the owner asks
```
- **Don't start the tunnel unless the owner asks for it** (owner decision, 2026-12-10). By default run only the app locally in Docker (`preview` or `dev`). When asked, start `tunnel` and find the URL with `docker compose logs tunnel`.
- The link changes whenever those containers restart. To ship a change and keep the same link, run `docker compose run --rm build`: preview serves the new `dist` from the shared folder without a restart.
- **Sample places for phone testing** (owner request, 2026-12-10): `docker compose run --rm -e VITE_SAMPLE_PLACES=1 build` makes a build that, on a phone with no saved places, starts with the example places in `src/samplePlaces.ts`. It never overwrites saved places. Normal builds don't include them. Run e2e only against a normal build: the first-run flows expect no places.

## Known limits and gotchas
- **Missing house numbers:** OSM lacks many Israeli house numbers. The fix is for the user to place the pin (tap the map, drag it, or "Use my current location"), not another geocoder.
- **Background arrival:** iOS freezes PWAs in the background, so arrival is only detected while Stopwise is on screen.
- **Dark map:** comes from a CSS filter on `.leaflet-tile-pane`, not a second tile service.
- **Not verified on the real iPhone yet:** installing, getting the current location, the Waze/Google Maps handoff, the phone back gesture, scanning a home QR code, and the `tel:` call from the installed app followed by the nav handoff on return.
- **Shared links on iPhone:** the Camera opens a link in Safari, whose storage is separate from the installed app's. The app works around this with Copy link in Safari and pasting into the Places search. Don't remove the paste path.
- **Hosting:** GitHub Pages at https://shm00lik.github.io/stopwise/ (owner decision, 2026-12-14). `.github/workflows/pages.yml` runs the tests and a normal build (no sample places) in the Docker image on every push to `main`, then publishes `dist`. A push to `main` is a release. An installed app picks up a new version on its next launch or the one after. The link-preview tags (`og:*` in `index.html`, for WhatsApp and the like) use absolute URLs to this site, so update them if the address changes.

## Working here
- Make small changes, then run tests and build in Docker before calling something done. For UI changes, check at 375×812 in Hebrew.
- **Tests come with the change.**
  - Logic goes in `src/core/*.test.ts`.
  - Screen behaviour goes in `src/screens/*.test.tsx`, using `src/test/harness.tsx`: fake network, `fakeGps().move()`, `clockAt()`.
  - Whole journeys go in `e2e/*.spec.ts`.
  - Test files are type-checked by the build.
  - Tests never call the real OSRM/Photon/tile servers.
- Git: `main` on GitHub (`Shm00lik/stopwise`). Make one small, meaningful commit per change, using Conventional Commit messages (`feat:`, `fix:`, `style:`, `build:`, `docs:`).
- **Keep the docs true, in the same commit as the change.** Before committing, check whether the change makes anything in these files wrong or incomplete, and fix it:
  - `AGENTS.md`: rules, code map, commands, limits
  - `PRODUCT.md`: users, purpose, capabilities, constraints, principles
  - `docs/design.md`: how it works, visual design
  - `README.md`: commands, services

  A new owner decision gets written down with its date. Don't wait to be asked.
