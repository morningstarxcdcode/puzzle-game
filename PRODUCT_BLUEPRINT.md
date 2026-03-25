# PRODUCT_BLUEPRINT

## Objective
Create a brand-compliant, high-retention Daily Puzzle Logic Game with offline-first completion tracking and a GitHub-style yearly heatmap.

## Research Synthesis (Adopt Now)
- Daily puzzle cadence with single clear action loop: open -> solve -> submit -> feedback.
- Lightweight share output to support user habit and virality.
- Streak and milestone framing to improve repeat visits.
- Yearly visual history (heatmap) for progress memory and motivation.

## Technical Decisions from Local Guidelines
- React-first frontend with strict linting/testing setup.
- Offline-first local storage for daily progress (`IndexedDB` via `idb`).
- Smart sync behavior with batched writes (`>= 5` pending entries or forced online flush).
- Keep server payload minimal: date, score, time only; no puzzle content sync.

## Phase Mapping
### Phase 1 (Done in codebase)
- Brand token system, logo, font self-hosting, icon policy, responsive visual shell.

### Phase 2 (Done in docs)
- Product blueprint and compliance documentation locked in repo.

### Phase 3 (Implemented baseline)
- Daily puzzle engine, submit/result, streaks, badges, yearly heatmap, share output, local-first sync adapter.

## KPIs and Quality Gates
- Lighthouse target: 95+
- Strong keyboard accessibility and focus visibility
- High test reliability for streak, heatmap date mapping, and sync batching logic
