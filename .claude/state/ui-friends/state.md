# Mission ui-friends: restyle the app as mockup D (Friends)

## Current state
Small task. Step: implement. Branch `claude/app-ui-redesign-mockups-5671ac`, base a28c560.

## In flight
- (none yet)

## Next steps
1. dm-implementer: brief `briefs/implement.md`, pack `context/restyle.md`.
2. dm-verifier: screenshots at 375x812, Hebrew, of Plan, Result, Drive, Places, PlaceEditor.
3. dm-reviewer: one review, max 2 fix rounds.
4. Full gates in Docker: test, build, e2e (preview), pwa-check.

## Setup
- Compose project is the worktree dir name (unique). Ports: preview 4173 (nothing else running on it, checked 2026-12-10).
- `docker compose run --rm --build test` · `docker compose run --rm --build build`
- `docker compose up --build -d preview` → http://localhost:4173 · `docker compose run --rm e2e` · `docker compose run --rm pwa-check`
- Tear down: `docker compose down --volumes --remove-orphans --rmi local`

## Resource ledger
- compose project of this worktree (test/build/preview/e2e/pwa-check containers + images)

## Decisions (Decided for you — overrule if you disagree)
1. Drive "next" button is gender-neutral: "אספנו את {name}" / "Picked up {name}" (the mockup's "עלתה" is gendered).
2. Start and destination stay native `<select>`s, styled as pills (iOS wheel picker, least code).
3. Pickups become a 3-column face grid; the search field stays when there are more than 6 places.
4. Places and PlaceEditor (not mocked) get the same tokens: avatar rows, pill buttons, Fredoka.
5. A stale `stopwise.theme` key in localStorage is ignored, not migrated.

## Plan
- [ ] restyle (one task: CSS tokens, fonts, icons, screens, map markers, drop light mode, docs, tests)
