# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
One person (the owner), on an iPhone, in Israel, inside one city. They plan a drive that picks up several friends and ends at a destination. They plan it right before leaving, often standing by the car, and use drive mode in the car, by day and at night.

## Product Purpose
Stopwise turns "who do I pick up first?" into the provably fastest order and the expected time at every stop. Then it hands each leg to Waze or Google Maps. Success means planning in under 30 seconds and never guessing the order again.

## Positioning
The pickup order is exactly optimal: it checks every possible order instead of going to the nearest stop first. It is private, with your places stored only on your phone, and it runs entirely on free public OpenStreetMap services.

## Operating Context
- Installed to the iPhone Home Screen.
- Used one-handed, in a hurry, sometimes in a dark car.
- Hands off to Waze or Google Maps, and iOS may freeze Stopwise in the background.
- Hebrew (RTL) first, with English available.

## Capabilities and Constraints
- Saved places (name, address, map pin, and an optional phone number, 2026-12-19).
- My home, shared with whoever picks you up as a QR code their phone's camera opens. It adds your home, and your phone number if you set one (2026-12-19), to their Stopwise (2026-12-18). You can also start or end a trip at it (2026-12-19).
- Plan: start (current location or a place), up to 8 pickups, and a destination, always leaving now.
- Trip rules (optional): who must or must not be picked up first or last, and who must be picked up before whom. The order is the fastest one that obeys them all.
- Result: a map, the route, and the time at each stop.
- Drive mode moves to the next stop automatically while Stopwise is on screen. At a stop with a phone number it first asks, full screen, whether to call that friend; calling or not both move on (owner, 2026-12-19).
- Free and keyless: OSRM, Photon, and OpenStreetMap tiles. There is no backend and no account. The static app is hosted free on GitHub Pages (2026-12-14).
- Many Israeli house numbers are missing from OpenStreetMap, so you place the exact pin yourself.
- Dark only: there is no light mode (owner decision, 2026-12-10; dark was the default since 2026-12-07).

## Brand Commitments
Name: Stopwise. Logo (owner request, 2026-12-14): the route drawn as an "S" from a small mint location pin at its top right, through three friend-coloured stops, to a destination ring, white on the dark navy background (`public/logo.svg`). It is the app icon and the favicon.

## Evidence on Hand
None. Never invent claims, users or reviews.

## Product Principles
- Fewest taps from opening the app to driving.
- Readable at a glance in a car, in daylight or at night.
- Fail plainly: when a free service is down, say so and say what to do.
- Your data stays on the phone.
