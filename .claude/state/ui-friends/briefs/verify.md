# Brief: verify restyle (round 1)
Context: `context/restyle.md` (what was agreed). Implementer report: `reports/restyle-implementer-1.md` (skim the summary only).
Live app: preview container on http://localhost:4173 (if it's down: `docker compose up --build -d preview` from the worktree root).
Viewport 375x812, Hebrew, dark. Seed data through localStorage before load (keys `stopwise.places` etc.; see `e2e/fixtures.ts` `seed()` for the shapes):
places Noa/נועה, Itay/איתי, Maya/מאיה, Dana/דנה, Omer/עומר (Tel Aviv homes), Cinema City Glilot/סינמה סיטי. Language he.
Tests must not hit real OSRM: for Result and Drive, seed `stopwise.activePlan` directly (shape in e2e fixtures / src/core/store.ts) instead of planning.
Screenshots to save under `screenshots/` (PNG), and look at each one:
1. restyle-plan.png — Plan with 3 pickups selected, 2 not.
2. restyle-result.png — Result (map tiles may fail offline; that's fine, say so).
3. restyle-drive.png — Drive on stop 2 of 3.
4. restyle-places.png — Places list. 5. restyle-editor.png — PlaceEditor of one place.
6. restyle-en-plan.png — Plan in English.
For each: does it match the D section of `mockups/index.html` (compare against it)? Any overlap, clipping, text overflow, unreadable contrast, icons that don't match the chunky-rounded style, or the tab pill covering content or the main button? Report in user words.
Full report: `reports/restyle-verifier-1.md`. Reply ≤10 lines: verdict PASS/ISSUES, numbered issues.
