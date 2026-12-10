# Context pack: restyle as design D (Friends)

## Goal
Make the real app look like the **D · Friends** section of `mockups/index.html` (open it; CSS under `/* D4 */`, icons `d4-*`,
markup in the last `<section class="dir">`). Dark only. Hebrew RTL first. Behaviour and logic stay the same.

## Decisions (from grilling.md + state.md, binding)
- Friend colour: automatic, from a fixed palette indexed by a hash of `place.id` (stable forever, no stored data change).
  Palette from mockup: #ff8f7e #6ec1ff #c6a8ff #7be0b0 #ffd36e; add 3 more in the same pastel family (8 total). Face shows the
  first letter of the name, dark ink (#17182e) on the colour.
- Tabs keep their names: תכנון / מקומות (Plan / Places). Tab bar = floating pill (mockup `.d4 .tabs`); respect safe-area inset.
- Font: add `@fontsource/fredoka` (production dependency, approved), weights 400/500/600 incl. the Hebrew subset; import in `src/main.tsx`.
  Fredoka for everything. Inputs stay ≥16px.
- **Drop light mode**: delete `src/theme.ts`, the Settings switch in `src/screens/Places.tsx`, `appearance` i18n key, theme tests
  (`src/app.test.ts` theme block, `src/screens/Places.test.tsx` ~l.205-215, `e2e/look.spec.ts` light-theme test, `e2e/fixtures.ts`
  `theme` seed option, harness `stored('theme')`). Keep `data-theme="dark"` off or on consistently; `meta theme-color` and
  `vite.config.ts` theme_color = the new background #17182e.
- Icons (`src/icons.tsx`): redraw every icon in the D style — chunky, rounded, 2.6 stroke or filled shapes (see `d4-*` symbols).
  Keep the same `IconName`s and `Icon` API so callers don't change. No emoji, no icon library.
- Copy (both dictionaries in `src/i18n.tsx`): Plan title "את מי אוספים?" / "Who are you picking up?"; Result heading
  "ב{name} ב־" + big time / "At {name} by"; Drive: "אוספים את" / "Picking up" above the big name; next button
  "אספנו את {name}" / "Picked up {name}" (gender-neutral; last stop keeps "סיום"/"Done"). Write in plain sentence case.

## Screens (match the mockup; Places/PlaceEditor not mocked: same tokens)
- PlanForm `src/screens/PlanForm.tsx` (149 l): title; "מ־" start pill (styled native select); face grid of places (3 cols,
  selected = full colour + white check badge; disabled = dimmed); search input stays when places.length > 6; "אל" destination pill;
  white pill CTA above the tab bar. Error + busy states stay as today.
- Result `src/screens/Result.tsx` (66 l): heading + big arrival time + stat chips (minutes, km, leaving now); map card (radius 28);
  timeline rows: avatar (start = "me" icon), name, +minutes leg gap, time; white pill "יאללה, נוסעים"; "whole route in Google Maps"
  and "edit trip" as quieter pills. `StopList` is shared with Drive.
- Drive `src/screens/Drive.tsx` (112 l): avatar progress strip (done dimmed, current ringed, destination pin); big 170px face;
  "אוספים את" + name; "צפי" chip; Waze / Google Maps pills; white next pill; live hint; end-trip text button. Final stop: destination
  shown with the pin, not a face. Keep the arrived toast.
- Places `src/screens/Places.tsx` (161 l) + PlaceEditor (153 l): list rows with avatar faces, pill buttons, same palette.
- MapView `src/MapView.tsx` (73 l): divIcon markers: start = white ring dot; pickup = friend-colour face with initial (needs the
  place id or colour passed in the points); destination = white pin icon. Route line white with dark casing.
- `src/index.css` (298 l): replace tokens at the top with D tokens (bg #17182e, surface #23254a, raised #2a2c55, muted #9a9cc9,
  faint #6f72a6, text #fff, CTA white with #17182e ink, danger #ff8a80). Logical properties only (RTL). Leaflet dark tile filter stays.

## Rules
- AGENTS.md rules apply (Docker only, both dictionaries, logical CSS, ≥16px inputs, safe areas, tests with the change).
- Update docs in the same change: AGENTS.md ("Apple / iOS look" rule → new owner decision dated 2026-12-10: design D Friends,
  dark only; light mode removed), PRODUCT.md (dark-mode line), docs/design.md "Visual design" section rewritten, README if it mentions theme.
- Tests: update existing screen tests for changed copy/structure; add a unit test for the colour picker (stable, in palette);
  keep e2e passing (`e2e/*.spec.ts` selectors may need updates).

## Commands (Docker, from the worktree root)
- `docker compose run --rm --build test` (vitest) · `docker compose run --rm --build build` (tsc + vite)
- `docker compose up --build -d preview` then `docker compose run --rm e2e` and `docker compose run --rm pwa-check`
- After adding the npm package, the image must rebuild (`--build`); install via `docker compose run --rm test npm i @fontsource/fredoka` so the lockfile updates.
