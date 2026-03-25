🔥 Objective

Display a GitHub-style contribution heatmap showing:

    Daily puzzle completion
    Streak continuity
    Intensity (score/time/difficulty-based coloring)
    Works offline
    Minimal backend sync
    Scales to millions of users

🏗 Architecture Approach (Client-First)
Core Principle:

The heatmap must work 100% offline, with server only syncing aggregated stats.
🧠 Data Strategy
Client-Side (Primary Source of Truth)

Store daily activity in IndexedDB:

dailyActivity {
  date: "YYYY-MM-DD",
  solved: boolean,
  score: number,
  timeTaken: number,
  difficulty: number,
  synced: boolean
}

IndexedDB library:

    Use idb (lightweight wrapper)
    Avoid localStorage (size + performance issues)

Server-Side (Minimal Write Model)

PostgreSQL schema:

CREATE TABLE daily_scores (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES users(id),
  date DATE NOT NULL,
  score INT,
  time_taken INT,
  UNIQUE(user_id, date)
);

Only sync:

    Date
    Score
    Time
    No puzzle data

🧩 Heatmap Rendering Strategy (React)
Component Design

HeatmapContainer
 ├── HeatmapGrid
 │     ├── HeatmapColumn (Week)
 │           ├── HeatmapCell (Day)
 └── Tooltip

🧮 Deterministic Date Mapping

Use dayjs:

const startOfYear = dayjs().startOf("year")
const today = dayjs()

const days = []
for (let i = 0; i < 365; i++) {
  days.push(startOfYear.add(i, "day"))
}

Map into 7-row grid (weeks as columns).
🎨 Intensity Logic

Color levels:

ConditionColor LevelNot played0Solved Easy1Solved Medium2Solved Hard3Perfect score4

Example Tailwind:

const intensityMap = {
  0: "bg-gray-200",
  1: "bg-green-200",
  2: "bg-green-400",
  3: "bg-green-600",
  4: "bg-green-800"
}

⚡ Performance Optimization

For 365 cells performance is trivial, but for future multi-year view:

    Use React.memo for HeatmapCell
    Avoid recalculating grid on every render
    Memoize processed activity data

const heatmapData = useMemo(() => {
   return processActivityData(activity)
}, [activity])

🔄 Sync Strategy (Cost Optimized)
Smart Sync Rules

Only sync if:

    User logged in
    Activity synced = false
    App regains internet

Batch API:

POST /sync/daily-scores

Payload:

{
  "entries": [
    { "date": "2026-02-14", "score": 120, "timeTaken": 45 }
  ]
}

Server:

    Upsert (Prisma upsert)
    Return success
    Client marks as synced

🧠 Streak Logic (Client-Side)

Never trust server for streak display.

function calculateStreak(activityList) {
  let streak = 0
  let current = dayjs()

  while (activityList[current.format("YYYY-MM-DD")]?.solved) {
    streak++
    current = current.subtract(1, "day")
  }

  return streak
}

Server stores streak only for leaderboard display.
🎯 Advanced Features (High Retention)
1️⃣ Animated Cell Reveal

Use Framer Motion

    Animate today’s completion
    Scale pulse effect on streak milestones

2️⃣ Tooltip on Hover

Show:

    Date
    Score
    Time
    Difficulty

3️⃣ Milestone Badges

Trigger badges:

    7-day streak
    30-day streak
    100 days completed
    Perfect month

Stored client-side in achievements DB.
🧪 Test Cases (Production-Level)
Unit Tests (Jest + React Testing Library)

    Correct date grid generation
    Leap year handling
    Timezone edge cases
    Streak resets correctly
    Offline data retrieval works

Edge Cases

CaseHandlingUser changes timezoneUse local midnight logic onlyUser manipulates device dateValidate server date on syncLeap yearGenerate 366 days dynamicallyPartial day playMark solved only after completion
📊 Scalability Considerations (5M+ Users)
Server Load

Heatmap generates:

    0 read requests daily
    1 write per day per active user

Even at 1M DAU:

    1M writes/day
    Serverless Postgres (Neon) handles easily

Leaderboard Scaling

Use:

    Daily materialized view
    Only Top 100 returned
    Redis cache (future optimization)

🔐 Security Consideration

Since validation is client-side:

    Use deterministic puzzle seed with HMAC secret
    On sync, verify:
    Date matches server date
    Score within logical bounds
    Time not unrealistic

Never trust raw client score blindly.
💡 Startup Cost Optimization

    No puzzle storage in DB
    No heatmap computation server-side
    No daily fetch
    IndexedDB = free scaling
    Serverless functions = pay per request

📌 UI Polish Ideas

    GitHub-style gradient legend
    Year dropdown (future proof)
    Share streak as image
    Animated streak fire icon 🔥

🚀 Future Evolution

After Flutter app launch:

    Same heatmap logic
    Shared seed generation logic
    Common validation algorithm
    Same sync endpoint

Make heatmap logic platform-agnostic (pure JS logic library reusable in Flutter via Dart port).