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

After changing `package.json`, add `--build` so the image reinstalls dependencies.

## Services used (free, no keys)
- Routing: OSRM at `routing.openstreetmap.de` (FOSSGIS), with fallback `router.project-osrm.org`
- Address search: Photon (`photon.komoot.io`), only while adding or editing a place
- Map: OpenStreetMap tiles through Leaflet

## Still to check on a real iPhone (needs HTTPS hosting)
- Adding the app to the Home Screen and opening it in standalone mode
- Getting the current location
- Waze and Google Maps buttons opening the apps from the installed PWA
