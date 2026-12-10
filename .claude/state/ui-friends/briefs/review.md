# Brief: code review of the restyle (round 1)
Context: `context/restyle.md` (agreed scope + decisions). Diff: `git diff 05fbaf5..928da7b -- . ':!.claude'` in the worktree root.
Implementer report: `reports/restyle-implementer-1.md`. Verifier: `reports/restyle-verifier-1.md` + `screenshots/`.
Review the whole task once: correctness, RTL/logical properties, ≥16px inputs, safe areas, a11y (labels, focus, tap targets ≥44px),
both i18n dictionaries complete, dead code left from light mode, docs true (AGENTS.md, PRODUCT.md, docs/design.md, README),
tests meaningful (not weakened; check the e2e pin-tap move in places.spec.ts is a real layout need, not hiding a bug).
Manager's own observations to confirm or reject (look at screenshots/restyle-result.jpg):
- O1: Result map card: tiles cover only part of the card, markers crowd one edge — missing invalidateSize/fitBounds after the new layout?
- O2: The floating tab pill covers the last buttons on Result and the editor's delete button until scrolled; is there enough bottom padding so the end of every screen scrolls fully clear of the pill?
- O3: Places-list up/down arrows look smaller than 44px tap targets.
Run filtered vitest in Docker if you need (`docker compose run --rm test npx vitest run <file>`); don't run full suites.
Findings: id, HIGH/MEDIUM/LOW/NIT, file:line, failure scenario, smallest fix. Verdict CLEAN or CHANGES.
Full report: `reports/restyle-reviewer-1.md`. Reply ≤10 lines.
