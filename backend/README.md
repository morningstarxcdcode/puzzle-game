# Daily Puzzle Logic Game API

## Setup
1. Copy `.env.example` to `.env`.
2. Start Postgres from project root using Docker Compose.
3. Install dependencies, generate Prisma client, and run the initial migration.
4. Treat this schema as a fresh rollout; older device-owned server rows are not backfilled and users recover prior progress from local-history merge after sign-in.

```bash
npm install
npm run prisma:generate
npm run prisma:migrate
npm run dev
```

## Environment
- `DATABASE_URL`: Postgres connection string
- `PORT`: API port, defaults to `8787`
- `FRONTEND_ORIGIN`: comma-separated allowed frontend origins
- `AUTH_SECRET`: required to enable Google auth
- `GOOGLE_CLIENT_ID`: Google OAuth client ID
- `GOOGLE_CLIENT_SECRET`: Google OAuth client secret
- `PUZZLE_HMAC_SECRET`: optional override for signed daily seed verification

## Auth Notes
- Guest mode works without Google credentials.
- When auth vars are set, Auth.js mounts on `/api/v1/auth/*`.
- Local Google callback URL: `http://localhost:8787/api/v1/auth/callback/google`
- Production callback URL: `https://<your-domain>/api/v1/auth/callback/google`

## Endpoints
- `GET /health`
- `GET /api/v1/auth/session`
- `POST /api/v1/auth/logout`
- `GET /api/v1/puzzle-seeds?start=<YYYY-MM-DD>&days=<1-8>`
- `POST /api/v1/account/merge-local-history`
- `POST /api/v1/sync/daily-scores`
- `GET /api/v1/activity/heatmap?year=<year>`
- `GET /api/v1/activity/streak`
- `GET /api/v1/activity/summary`
- `GET /api/v1/leaderboard/daily?date=<YYYY-MM-DD>&limit=<1-100>`
- `POST /api/v1/challenges`
- `GET /api/v1/challenges/:code`

## Verification Rules
- Only aggregate daily result data is stored server-side.
- Heatmap and streak rendering remain client-first and IndexedDB-backed.
- Daily sync accepts only date, score, time, and lightweight verification metadata.
- Verified leaderboard/challenge entries require a valid HMAC seed signature plus score/time bounds that match server rules.
