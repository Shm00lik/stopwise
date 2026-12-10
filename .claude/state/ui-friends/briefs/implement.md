# Brief: implement restyle (round 1)
Read first: `.claude/state/ui-friends/context/restyle.md` (everything you need), then `mockups/index.html` D section.
Worktree: D:/Desktop/Programming/stopwise/.claude/worktrees/app-ui-redesign-mockups-5671ac, branch claude/app-ui-redesign-mockups-5671ac, base a28c560. Work here directly (no new worktree).
Do not edit `.claude/state/**` except writing your report. Do not push. Do not commit `mockups/`.
Commits: small Conventional Commits, e.g. build: add Fredoka; style: friend colours + tokens; feat!: drop light mode; style: screens; docs. Each commit's tests pass. End every commit message with the line:
Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Proof: unit test for the friend-colour function red then green; all vitest + build green in Docker; e2e green against preview. Take your own 375x812 screenshot only if you need it; the verifier does the official ones.
Report: full report to `.claude/state/ui-friends/reports/restyle-implementer-1.md`; reply with ≤10 lines (verdict, test counts, commit SHAs, open questions). Leave the preview container running at the end on port 4173.
