# Stopwise

A personal PWA that plans the best pickup order for a drive with several friends, then hands each leg to Waze or Google Maps. Free with no accounts, and your data stays on the device. Design: [docs/design.md](docs/design.md).

## Run (everything runs in Docker)

| What | Command |
|---|---|
| Unit tests | `docker compose run --rm --build test` |
| Type-check and build | `docker compose run --rm --build build` |
| Dev server (http://localhost:5173) | `docker compose up --build dev` |
| Production preview (http://localhost:4173) | `docker compose up --build -d preview` |
| PWA check (service worker and offline), after preview is up | `docker compose run --rm pwa-check` |
| Redraw app icons from `public/logo.svg` | `docker compose run --rm icons` |
| Browser user flows (iPhone WebKit + Android Chromium), after preview is up | `docker compose run --rm e2e` |

After changing `package.json`, add `--build` so the image reinstalls dependencies, and recreate preview with `docker compose up -d --build -V preview` (`-V` drops its old `node_modules`).

## Tests
- **Unit** (`src/core/*.test.ts`, `src/app.test.ts`): optimizer checked against brute force on random road networks, times, geo, links, storage, the OSRM/Photon clients, translations.
- **Screens** (`src/screens/*.test.tsx`, jsdom + Testing Library): every screen driven like a user, with fake routing/search (`src/test/harness.tsx`), a controllable GPS, and a stand-in map.
- **Browser** (`e2e/*.spec.ts`, Playwright): the built app in WebKit at iPhone 13 size and Chromium at Pixel 7 size, with the real Leaflet map. Routing, search, tiles and the Waze/Google Maps pages are answered locally, so tests never touch the free services.

## Services used (free, no keys)
- Routing: OSRM at `routing.openstreetmap.de` (FOSSGIS), with fallback `router.project-osrm.org`
- Address search: Photon (`photon.komoot.io`), only while adding or editing a place
- Map: OpenStreetMap tiles through Leaflet

## Hosting
GitHub Pages: https://shm00lik.github.io/stopwise/. Every push to `main` runs the tests and build in Docker and publishes the result (`.github/workflows/pages.yml`).

## Still to check on a real iPhone
- Adding the app to the Home Screen and opening it in standalone mode
- Getting the current location
- Waze and Google Maps buttons opening the apps from the installed PWA
- Scanning a home's QR code with the Camera, and carrying the link from Safari into the installed app by copy and paste
- Calling a friend from drive mode (`tel:`), then Waze or Google Maps opening for the next stop when you come back

## React Native app (Expo Go)
```
docker compose run --rm native-install            # once: npm install in native/
docker compose run --rm native-check              # type-check
docker compose up -d native-tunnel                # public https link, no account
docker compose logs native-tunnel                 # find https://<words>.trycloudflare.com
EXPO_PACKAGER_PROXY_URL=https://<words>.trycloudflare.com EXPO_PUBLIC_SAMPLE_PLACES=1 docker compose up -d native
```
Then open `exps://<words>.trycloudflare.com` in Expo Go (SDK 58). Leave `EXPO_PUBLIC_SAMPLE_PLACES` out for a clean start. The tunnel address changes every time the tunnel restarts.
