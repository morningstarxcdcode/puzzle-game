import "dotenv/config";
import crypto from "node:crypto";
import cors from "cors";
import express, { type Request, type Response } from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { ExpressAuth, getSession, type ExpressAuthConfig } from "@auth/express";
import Google from "@auth/express/providers/google";
import { PrismaClient } from "@prisma/client";
import { z } from "zod";
import {
  addDays,
  buildDailySeed,
  canonicalizeVerifiedEntry,
  computeStreaks,
  isSyncDateReasonable,
  normalizeDate,
  signDailySeed,
  toDateKey
} from "./lib/verification.js";

const prisma = new PrismaClient();
const app = express();
const port = Number(process.env.PORT ?? 8787);
const authEnabled = Boolean(process.env.AUTH_SECRET && process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
const seedSecret = process.env.PUZZLE_HMAC_SECRET ?? process.env.AUTH_SECRET ?? "dev-seed-secret-change-me";

type AppSession = {
  user?: {
    id?: string;
    name?: string | null;
    email?: string | null;
    image?: string | null;
  };
};

type SyncEntryInput = z.infer<typeof syncEntrySchema>;

const buildCorsOrigin = (): cors.CorsOptions["origin"] => {
  const raw = process.env.FRONTEND_ORIGIN?.trim();
  if (!raw) {
    return true;
  }

  const origins = raw
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);

  return origins;
};

app.set("trust proxy", 1);
app.use(
  helmet({
    crossOriginResourcePolicy: false
  })
);
app.use(
  cors({
    origin: buildCorsOrigin(),
    credentials: true
  })
);
app.use(express.json({ limit: "300kb" }));

const authLimiter = rateLimit({
  windowMs: 60_000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false
});

const syncLimiter = rateLimit({
  windowMs: 60_000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false
});

const leaderboardLimiter = rateLimit({
  windowMs: 60_000,
  max: 90,
  standardHeaders: true,
  legacyHeaders: false
});

const syncEntrySchema = z.object({
  id: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  score: z.number().int().min(10).max(300),
  timeTaken: z.number().int().min(1).max(3600),
  difficulty: z.number().int().min(1).max(3).default(1),
  attempts: z.number().int().min(1).max(10).default(1),
  hintUsed: z.boolean().default(false),
  seedSignature: z.string().min(16).max(128).optional()
});

const syncPayloadSchema = z.object({
  timezone: z.string().min(1),
  deviceDate: z.string().min(1),
  appVersion: z.string().min(1),
  entries: z.array(syncEntrySchema).max(50)
});

const mergePayloadSchema = z.object({
  deviceId: z.string().min(4).max(100).optional(),
  bestSprintScore: z.number().int().min(0).max(10000).optional(),
  entries: z.array(syncEntrySchema).max(500)
});

const seedWindowSchema = z.object({
  start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  days: z.coerce.number().int().min(1).max(8).default(8)
});

const yearQuerySchema = z.object({
  year: z.coerce.number().int().min(2000).max(2100)
});

const leaderboardQuerySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  limit: z.coerce.number().int().min(1).max(100).default(25)
});

const challengeCreateSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
});

const upsertOAuthUser = async (input: {
  email?: string | null;
  name?: string | null;
  image?: string | null;
  provider?: string;
  subject?: string | null;
}) => {
  const { email, name, image, provider, subject } = input;

  let existing = subject
    ? await prisma.user.findUnique({
        where: {
          oauthSubject: subject
        }
      })
    : null;

  if (!existing && email) {
    existing = await prisma.user.findUnique({
      where: {
        email
      }
    });
  }

  if (existing) {
    const updated = await prisma.user.update({
      where: { id: existing.id },
      data: {
        email: email ?? existing.email,
        name: name ?? existing.name,
        image: image ?? existing.image,
        oauthProvider: provider ?? existing.oauthProvider,
        oauthSubject: subject ?? existing.oauthSubject
      }
    });

    await prisma.userStat.upsert({
      where: { userId: updated.id },
      update: {},
      create: { userId: updated.id }
    });

    return updated;
  }

  const created = await prisma.user.create({
    data: {
      email,
      name,
      image,
      oauthProvider: provider,
      oauthSubject: subject
    }
  });

  await prisma.userStat.create({
    data: {
      userId: created.id
    }
  });

  return created;
};

const authConfig: ExpressAuthConfig | null = authEnabled
  ? {
      trustHost: true,
      secret: process.env.AUTH_SECRET,
      session: {
        strategy: "jwt"
      },
      providers: [
        Google({
          clientId: process.env.GOOGLE_CLIENT_ID ?? "",
          clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
          authorization: {
            params: {
              prompt: "consent",
              access_type: "offline",
              response_type: "code"
            }
          }
        })
      ],
      callbacks: {
        async jwt({ token, account, profile, user }) {
          if (account?.provider === "google") {
            const appUser = await upsertOAuthUser({
              email: user?.email ?? (typeof token.email === "string" ? token.email : null),
              name: user?.name ?? (typeof token.name === "string" ? token.name : null),
              image: user?.image ?? (typeof token.picture === "string" ? token.picture : null),
              provider: account.provider,
              subject: typeof profile?.sub === "string" ? profile.sub : account.providerAccountId
            });

            token.userId = appUser.id;
            token.email = appUser.email ?? undefined;
            token.name = appUser.name ?? undefined;
            token.picture = appUser.image ?? undefined;
          } else if (!token.userId && typeof token.email === "string") {
            const existing = await prisma.user.findUnique({
              where: {
                email: token.email
              }
            });
            if (existing) {
              token.userId = existing.id;
            }
          }

          return token;
        },
        async session({ session, token }) {
          if (session.user && typeof token.userId === "string") {
            session.user.id = token.userId;
          }
          return session;
        }
      }
    }
  : null;

const getAppSession = async (req: Request): Promise<AppSession | null> => {
  if (!authConfig) {
    return null;
  }

  try {
    return (await getSession(req, authConfig)) as AppSession | null;
  } catch {
    return null;
  }
};

const getRequiredUserId = async (req: Request, res: Response): Promise<string | null> => {
  const session = await getAppSession(req);
  const userId = session?.user?.id;

  if (!userId) {
    res.status(401).json({
      error: "Authentication required",
      authAvailable: authEnabled
    });
    return null;
  }

  return userId;
};

const recomputeUserStats = async (userId: string, bestSprintScoreOverride?: number) => {
  const rows = await prisma.dailyScore.findMany({
    where: { userId },
    orderBy: { date: "asc" }
  });

  const { _avg } = await prisma.dailyScore.aggregate({
    where: { userId },
    _avg: {
      score: true,
      timeTaken: true
    }
  });

  const streaks = computeStreaks(rows.map((row) => toDateKey(row.date)));
  const bestSprintScore =
    bestSprintScoreOverride ??
    (await prisma.userStat.findUnique({
      where: { userId },
      select: { bestSprintScore: true }
    }))?.bestSprintScore ??
    0;

  return prisma.userStat.upsert({
    where: { userId },
    update: {
      currentStreak: streaks.current,
      bestStreak: streaks.best,
      totalSolved: rows.length,
      averageScore: Math.round(_avg.score ?? 0),
      averageTimeTaken: Math.round(_avg.timeTaken ?? 0),
      bestSprintScore,
      lastSolvedDate: rows.at(-1)?.date ?? null
    },
    create: {
      userId,
      currentStreak: streaks.current,
      bestStreak: streaks.best,
      totalSolved: rows.length,
      averageScore: Math.round(_avg.score ?? 0),
      averageTimeTaken: Math.round(_avg.timeTaken ?? 0),
      bestSprintScore,
      lastSolvedDate: rows.at(-1)?.date ?? null
    }
  });
};

const shouldReplaceDailyScore = (
  existing: {
    score: number;
    timeTaken: number;
    attempts: number;
    verified: boolean;
  },
  candidate: {
    score: number;
    timeTaken: number;
    attempts: number;
    verified: boolean;
  }
): boolean => {
  if (candidate.verified && !existing.verified) {
    return true;
  }
  if (!candidate.verified && existing.verified) {
    return false;
  }
  if (candidate.score !== existing.score) {
    return candidate.score > existing.score;
  }
  if (candidate.timeTaken !== existing.timeTaken) {
    return candidate.timeTaken < existing.timeTaken;
  }
  if (candidate.attempts !== existing.attempts) {
    return candidate.attempts < existing.attempts;
  }
  return candidate.verified && !existing.verified;
};

const mergeOneEntry = async (userId: string, entry: SyncEntryInput): Promise<boolean> => {
  if (!isSyncDateReasonable(entry.date)) {
    return false;
  }

  const verifiedEntry = canonicalizeVerifiedEntry(entry, seedSecret);
  if (!verifiedEntry) {
    return false;
  }

  const date = normalizeDate(verifiedEntry.date);
  const existing = await prisma.dailyScore.findUnique({
    where: {
      userId_date: {
        userId,
        date
      }
    }
  });

  const nextData = {
    score: verifiedEntry.score,
    timeTaken: verifiedEntry.timeTaken,
    difficulty: verifiedEntry.difficulty,
    attempts: verifiedEntry.attempts,
    hintUsed: verifiedEntry.hintUsed,
    verified: true,
    seedSignature: verifiedEntry.seedSignature,
    syncedAt: new Date()
  };

  if (!existing) {
    await prisma.dailyScore.create({
      data: {
        userId,
        date,
        ...nextData
      }
    });
    return true;
  }

  if (!shouldReplaceDailyScore(existing, nextData)) {
    return true;
  }

  await prisma.dailyScore.update({
    where: {
      userId_date: {
        userId,
        date
      }
    },
    data: nextData
  });

  return true;
};

const generateChallengeCode = async (): Promise<string> => {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const code = crypto.randomBytes(4).toString("hex");
    const exists = await prisma.challenge.findUnique({
      where: { code }
    });
    if (!exists) {
      return code;
    }
  }

  return crypto.randomUUID().replace(/-/g, "").slice(0, 12);
};

const clearSessionCookies = (res: Response): void => {
  const cookieNames = [
    "authjs.session-token",
    "__Secure-authjs.session-token",
    "authjs.callback-url",
    "authjs.csrf-token",
    "__Host-authjs.csrf-token"
  ];

  for (const name of cookieNames) {
    res.clearCookie(name, {
      httpOnly: true,
      sameSite: "lax",
      path: "/"
    });
  }
};

app.get("/health", (_req, res) => {
  res.json({
    ok: true,
    authEnabled
  });
});

app.get("/api/v1/auth/session", async (req, res) => {
  const session = await getAppSession(req);
  const userId = session?.user?.id;

  if (!userId) {
    res.json({
      authAvailable: authEnabled,
      authenticated: false,
      mode: "guest"
    });
    return;
  }

  const stats = await prisma.userStat.findUnique({
    where: { userId }
  });

  res.json({
    authAvailable: authEnabled,
    authenticated: true,
    mode: "user",
    user: {
      id: userId,
      name: session?.user?.name ?? null,
      email: session?.user?.email ?? null,
      image: session?.user?.image ?? null
    },
    stats
  });
});

app.post("/api/v1/auth/logout", authLimiter, (_req, res) => {
  clearSessionCookies(res);
  res.json({ ok: true });
});

if (authConfig) {
  app.use("/api/v1/auth/*", authLimiter, ExpressAuth(authConfig));
} else {
  app.all("/api/v1/auth/*", authLimiter, (_req, res) => {
    res.status(503).json({
      error: "Google auth is not configured",
      authAvailable: false
    });
  });
}

app.get("/api/v1/puzzle-seeds", async (req, res) => {
  const parse = seedWindowSchema.safeParse(req.query);
  if (!parse.success) {
    res.status(400).json({ error: "Invalid query", issues: parse.error.issues });
    return;
  }

  const { start, days } = parse.data;
  if (!isSyncDateReasonable(start)) {
    res.status(400).json({ error: "Invalid start date" });
    return;
  }

  const envelopes = Array.from({ length: days }, (_, index) => {
    const date = addDays(start, index);
    return {
      date,
      seed: buildDailySeed(date),
      signature: signDailySeed(date, seedSecret),
      expiresAt: `${addDays(date, 2)}T00:00:00.000Z`
    };
  });

  res.json({ entries: envelopes });
});

app.post("/api/v1/account/merge-local-history", syncLimiter, async (req, res) => {
  const userId = await getRequiredUserId(req, res);
  if (!userId) {
    return;
  }

  const parse = mergePayloadSchema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "Invalid payload", issues: parse.error.issues });
    return;
  }

  const payload = parse.data;
  const successIds: string[] = [];
  const rejectedIds: string[] = [];

  for (const entry of payload.entries) {
    try {
      const merged = await mergeOneEntry(userId, entry);
      if (merged) {
        successIds.push(entry.id);
      } else {
        rejectedIds.push(entry.id);
      }
    } catch {
      rejectedIds.push(entry.id);
    }
  }

  const existingSprintScore =
    (await prisma.userStat.findUnique({
      where: { userId },
      select: { bestSprintScore: true }
    }))?.bestSprintScore ?? 0;

  const stats = await recomputeUserStats(userId, Math.max(existingSprintScore, payload.bestSprintScore ?? 0));
  res.json({
    successIds,
    rejectedIds,
    mergedSprintScore: stats.bestSprintScore
  });
});

app.post("/api/v1/sync/daily-scores", syncLimiter, async (req, res) => {
  const userId = await getRequiredUserId(req, res);
  if (!userId) {
    return;
  }

  const parse = syncPayloadSchema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "Invalid payload", issues: parse.error.issues });
    return;
  }

  const successIds: string[] = [];
  const rejectedIds: string[] = [];

  for (const entry of parse.data.entries) {
    try {
      const merged = await mergeOneEntry(userId, entry);
      if (merged) {
        successIds.push(entry.id);
      } else {
        rejectedIds.push(entry.id);
      }
    } catch {
      rejectedIds.push(entry.id);
    }
  }

  await recomputeUserStats(userId);
  res.json({ successIds, rejectedIds });
});

app.get("/api/v1/activity/heatmap", async (req, res) => {
  const userId = await getRequiredUserId(req, res);
  if (!userId) {
    return;
  }

  const parse = yearQuerySchema.safeParse(req.query);
  if (!parse.success) {
    res.status(400).json({ error: "Invalid query", issues: parse.error.issues });
    return;
  }

  const from = new Date(Date.UTC(parse.data.year, 0, 1));
  const to = new Date(Date.UTC(parse.data.year, 11, 31, 23, 59, 59));
  const rows = await prisma.dailyScore.findMany({
    where: {
      userId,
      date: {
        gte: from,
        lte: to
      }
    },
    orderBy: {
      date: "asc"
    }
  });

  res.json({
    entries: rows.map((row) => ({
      date: toDateKey(row.date),
      score: row.score,
      timeTaken: row.timeTaken,
      difficulty: row.difficulty,
      attempts: row.attempts,
      hintUsed: row.hintUsed,
      verified: row.verified
    }))
  });
});

app.get("/api/v1/activity/streak", async (req, res) => {
  const userId = await getRequiredUserId(req, res);
  if (!userId) {
    return;
  }

  const stats = await recomputeUserStats(userId);
  res.json({
    current: stats.currentStreak,
    best: stats.bestStreak
  });
});

app.get("/api/v1/activity/summary", async (req, res) => {
  const userId = await getRequiredUserId(req, res);
  if (!userId) {
    return;
  }

  const stats = await recomputeUserStats(userId);
  res.json({
    totalSolved: stats.totalSolved,
    averageScore: stats.averageScore,
    averageTimeTaken: stats.averageTimeTaken,
    bestSprintScore: stats.bestSprintScore,
    currentStreak: stats.currentStreak,
    bestStreak: stats.bestStreak
  });
});

app.get("/api/v1/leaderboard/daily", leaderboardLimiter, async (req, res) => {
  const userId = await getRequiredUserId(req, res);
  if (!userId) {
    return;
  }

  const parse = leaderboardQuerySchema.safeParse(req.query);
  if (!parse.success) {
    res.status(400).json({ error: "Invalid query", issues: parse.error.issues });
    return;
  }

  if (!isSyncDateReasonable(parse.data.date)) {
    res.status(400).json({ error: "Invalid date" });
    return;
  }

  const date = normalizeDate(parse.data.date);
  const rows = await prisma.dailyScore.findMany({
    where: {
      date,
      verified: true
    },
    include: {
      user: true
    },
    orderBy: [{ score: "desc" }, { timeTaken: "asc" }, { updatedAt: "asc" }],
    take: parse.data.limit
  });

  res.json({
    entries: rows.map((row, index) => ({
      rank: index + 1,
      userId: row.userId,
      name: row.user.name ?? row.user.email ?? `Player-${row.userId.slice(-4)}`,
      image: row.user.image,
      score: row.score,
      timeTaken: row.timeTaken,
      difficulty: row.difficulty,
      isCurrentUser: row.userId === userId
    }))
  });
});

app.post("/api/v1/challenges", syncLimiter, async (req, res) => {
  const userId = await getRequiredUserId(req, res);
  if (!userId) {
    return;
  }

  const parse = challengeCreateSchema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "Invalid payload", issues: parse.error.issues });
    return;
  }

  if (!isSyncDateReasonable(parse.data.date)) {
    res.status(400).json({ error: "Invalid date" });
    return;
  }

  const score = await prisma.dailyScore.findUnique({
    where: {
      userId_date: {
        userId,
        date: normalizeDate(parse.data.date)
      }
    },
    include: {
      user: true
    }
  });

  if (!score || !score.verified) {
    res.status(400).json({ error: "Verified daily score required before creating a challenge" });
    return;
  }

  const code = await generateChallengeCode();
  const challenge = await prisma.challenge.create({
    data: {
      code,
      challengerUserId: userId,
      date: score.date,
      targetScore: score.score,
      targetTimeTaken: score.timeTaken,
      difficulty: score.difficulty,
      expiresAt: new Date(Date.UTC(score.date.getUTCFullYear(), score.date.getUTCMonth(), score.date.getUTCDate() + 2))
    },
    include: {
      challengerUser: true
    }
  });

  res.status(201).json({
    code: challenge.code,
    url: `/challenge/${challenge.code}`,
    challenge: {
      code: challenge.code,
      date: toDateKey(challenge.date),
      challenger: challenge.challengerUser.name ?? challenge.challengerUser.email ?? `Player-${userId.slice(-4)}`,
      targetScore: challenge.targetScore,
      targetTimeTaken: challenge.targetTimeTaken,
      difficulty: challenge.difficulty,
      expiresAt: challenge.expiresAt.toISOString()
    }
  });
});

app.get("/api/v1/challenges/:code", async (req, res) => {
  const code = String(req.params.code ?? "").trim();
  if (!code) {
    res.status(400).json({ error: "Challenge code required" });
    return;
  }

  const challenge = await prisma.challenge.findUnique({
    where: { code },
    include: {
      challengerUser: true
    }
  });

  if (!challenge) {
    res.status(404).json({ error: "Challenge not found" });
    return;
  }

  res.json({
    code: challenge.code,
    date: toDateKey(challenge.date),
    challenger: challenge.challengerUser.name ?? challenge.challengerUser.email ?? `Player-${challenge.challengerUserId.slice(-4)}`,
    targetScore: challenge.targetScore,
    targetTimeTaken: challenge.targetTimeTaken,
    difficulty: challenge.difficulty,
    expiresAt: challenge.expiresAt.toISOString(),
    isExpired: challenge.expiresAt.getTime() < Date.now()
  });
});

app.listen(port, () => {
  console.log(`API running on http://localhost:${port}`);
});
