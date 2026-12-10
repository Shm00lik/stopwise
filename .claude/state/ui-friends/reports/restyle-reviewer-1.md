# Review round 1 (saved by manager from the reviewer's reply): CHANGES, 0 HIGH, 1 MEDIUM, 2 LOW
- R1 MEDIUM src/index.css ~104 `.reorder .icon-btn` 36px < 44px tap target. Fix: 44px.
- R2 LOW src/MapView.tsx: no invalidateSize; Result map card tiles cover only part of the card (screenshot). Fix: invalidateSize before fitBounds in `Fit`, or ResizeObserver → invalidateSize + refit.
- R3 LOW rejected: main has bottom padding safe+110px; content scrolls clear of pill. No change.
- e2e pin-tap move: real layout need.
Passed: light mode fully removed, docs consistent, inputs 18px, logical props, safe areas, a11y labels, friendColor tested, tests not weakened.
