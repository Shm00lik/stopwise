# Brief: fix round 1
Context: `context/restyle.md`. Findings: `reports/restyle-reviewer-1.md` — fix R1 and R2 only.
- R1: Places reorder up/down buttons to ≥44px tap targets (src/index.css `.reorder .icon-btn`). Keep the look.
- R2: Result map card must fill with tiles and fit the route after layout: in src/MapView.tsx call `map.invalidateSize()` and refit
  when the container size changes (ResizeObserver on the map container, disconnected on unmount), smallest change. jsdom lacks
  ResizeObserver: guard it so unit tests still run.
Worktree root, branch, Docker commands: as in the context pack. One commit per fix (`fix:` / `style:`), ending with
Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Run in Docker: vitest (all) and build. Rebuild preview (`docker compose run --rm build`; preview serves the new dist) and screenshot the Result
screen at 375x812 after tiles load, saved to `screenshots/restyle-result-fixed.jpg` (seed activePlan like the verifier did; see `reports/restyle-verifier-1.md`).
Report: `reports/restyle-fix-1.md`; reply ≤10 lines with SHAs and counts.
