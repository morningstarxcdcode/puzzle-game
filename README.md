# Daily Puzzle Logic Game

Advanced Bluestock-compliant Daily Puzzle Logic Game with offline-first play, routed account/social surfaces, and a minimal verified sync backend.

## Frontend Features
- Strict Bluestock color/font/logo usage
- Automated brand asset parity test against `Brand - Guidelines`
- Full self-hosted font catalog parity (Poppins + Open Sans static sets)
- Icon-rich UI with Font Awesome + Bootstrap + Flaticon attribution-safe previews
- Daily + Practice + Sprint puzzle modes
- Deterministic puzzle generator (seeded)
- Hint system with score penalties
- Offline-first IndexedDB activity tracking
- Streaks, achievements, challenge links, and yearly heatmap with weekday alignment
- Account, leaderboard, and challenge routes with guest/local fallback

## Backend Features
- Express + Prisma + Postgres API service
- Optional Google auth via Auth.js with guest mode fallback
- Signed daily seed envelopes plus verified score sync
- Local-history merge into cloud profiles after sign-in
- Session-scoped activity, leaderboard, and challenge endpoints

## Run Frontend
```bash
npm install
npm run dev
```

## Run Backend
```bash
npm --prefix backend install
cp backend/.env.example backend/.env
npm --prefix backend run prisma:generate
npm --prefix backend run prisma:migrate
npm --prefix backend run dev
```

## Runtime Notes
- Guest mode works fully offline and keeps IndexedDB as the source of truth for heatmap and streak rendering.
- Signed-in mode batches verified daily score sync every 5 solves and unlocks leaderboard and cloud-backed challenges.
- Backend rollout is user-centric from the first Prisma migration; any pre-auth progress should be recovered from local-history merge after sign-in instead of a server-side device backfill.
- Google OAuth redirect URI for local development should be `http://localhost:8787/api/v1/auth/callback/google`.
- In production, set the redirect URI to `https://<your-domain>/api/v1/auth/callback/google` and set `FRONTEND_ORIGIN` to the public app origin.

## Validate Frontend
```bash
npm run lint
npm test
npm run test:coverage
npm run build
```

## Validate Backend
```bash
npm --prefix backend run prisma:generate
npm --prefix backend run build
```

## Start Local Postgres (Docker)
```bash
docker compose up -d
```

## Docs
- `BRAND_COMPLIANCE.md`
- `PRODUCT_BLUEPRINT.md`
- `ATTRIBUTIONS.md`
- `backend/README.md`
