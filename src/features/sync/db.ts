import { openDB } from "idb";
import { decodeActivityRecord, decodeActivityRecords, encodeActivityRecord } from "./activityCodec";
import type {
  AchievementEvent,
  AchievementState,
  ActivityRecord,
  PuzzleProgressSnapshot,
  PuzzleProgressSnapshotInput,
  ServerDailySeedEnvelope
} from "./types";

const DB_NAME = "daily-puzzle-logic-game";
const DB_VERSION = 6;
const DAILY_STORE = "dailyActivityV2";
const PRACTICE_STORE = "practiceActivityV2";
const ACHIEVEMENTS_STORE = "achievementsV2";
const META_STORE = "playerMetaV1";
const SEED_STORE = "dailySeedEnvelopeV1";
const PROGRESS_STORE = "puzzleProgressV1";
const PLAYER_META_KEY = "player-meta";
const DAILY_HINT_LIMIT = 3;

const getCurrentDateKey = (): string => new Date().toISOString().slice(0, 10);
const getCurrentTimestamp = (): string => new Date().toISOString();

type PlayerMeta = {
  id: typeof PLAYER_META_KEY;
  hintDate: string;
  hintsUsed: number;
  bestSprintScore: number;
  lastMergedUserId?: string;
  lastMergedAt?: string;
};

type HintQuotaState = {
  limit: number;
  used: number;
  remaining: number;
};

const normalizeMetaForDate = (meta: PlayerMeta, dateKey: string): PlayerMeta => {
  if (meta.hintDate === dateKey) {
    return meta;
  }

  return {
    ...meta,
    hintDate: dateKey,
    hintsUsed: 0
  };
};

const createDefaultMeta = (dateKey = getCurrentDateKey()): PlayerMeta => ({
  id: PLAYER_META_KEY,
  hintDate: dateKey,
  hintsUsed: 0,
  bestSprintScore: 0
});

const toHintQuotaState = (meta: PlayerMeta): HintQuotaState => ({
  limit: DAILY_HINT_LIMIT,
  used: meta.hintsUsed,
  remaining: Math.max(0, DAILY_HINT_LIMIT - meta.hintsUsed)
});

const normalizePuzzleProgressSnapshot = (
  snapshot: PuzzleProgressSnapshotInput
): PuzzleProgressSnapshot => ({
  ...snapshot,
  updatedAt: snapshot.updatedAt ?? getCurrentTimestamp()
});

const sortPuzzleProgressSnapshots = (rows: PuzzleProgressSnapshot[]): PuzzleProgressSnapshot[] =>
  rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.id.localeCompare(b.id));

const getDb = () =>
  openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(DAILY_STORE)) {
        const dailyStore = db.createObjectStore(DAILY_STORE, { keyPath: "id" });
        dailyStore.createIndex("by_date", "date", { unique: true });
        dailyStore.createIndex("by_synced", "synced");
      }

      if (!db.objectStoreNames.contains(PRACTICE_STORE)) {
        const practiceStore = db.createObjectStore(PRACTICE_STORE, { keyPath: "id" });
        practiceStore.createIndex("by_date", "date");
      }

      if (!db.objectStoreNames.contains(ACHIEVEMENTS_STORE)) {
        db.createObjectStore(ACHIEVEMENTS_STORE, { keyPath: "type" });
      }

      if (!db.objectStoreNames.contains(META_STORE)) {
        db.createObjectStore(META_STORE, { keyPath: "id" });
      }

      if (!db.objectStoreNames.contains(SEED_STORE)) {
        db.createObjectStore(SEED_STORE, { keyPath: "date" });
      }

      if (!db.objectStoreNames.contains(PROGRESS_STORE)) {
        const progressStore = db.createObjectStore(PROGRESS_STORE, { keyPath: "id" });
        progressStore.createIndex("by_mode", "mode");
        progressStore.createIndex("by_updatedAt", "updatedAt");
      }
    }
  });

const getPlayerMeta = async (dateKey = getCurrentDateKey()): Promise<PlayerMeta> => {
  const db = await getDb();
  const existing = (await db.get(META_STORE, PLAYER_META_KEY)) as PlayerMeta | undefined;
  if (!existing) {
    const created = createDefaultMeta(dateKey);
    await db.put(META_STORE, created);
    return created;
  }

  const normalized = normalizeMetaForDate(existing, dateKey);
  if (normalized !== existing) {
    await db.put(META_STORE, normalized);
  }

  return normalized;
};

export const upsertDailyActivity = async (activity: ActivityRecord): Promise<void> => {
  const db = await getDb();
  await db.put(DAILY_STORE, encodeActivityRecord(activity));
};

export const addPracticeActivity = async (activity: ActivityRecord): Promise<void> => {
  const db = await getDb();
  await db.put(PRACTICE_STORE, encodeActivityRecord(activity));
};

export const savePuzzleProgress = async (
  snapshot: PuzzleProgressSnapshotInput
): Promise<PuzzleProgressSnapshot> => {
  const db = await getDb();
  const normalized = normalizePuzzleProgressSnapshot(snapshot);
  await db.put(PROGRESS_STORE, normalized);
  return normalized;
};

export const getPuzzleProgress = async (id: string): Promise<PuzzleProgressSnapshot | undefined> => {
  const db = await getDb();
  return (await db.get(PROGRESS_STORE, id)) as PuzzleProgressSnapshot | undefined;
};

export const getLatestPuzzleProgress = async (
  mode?: PuzzleProgressSnapshot["mode"]
): Promise<PuzzleProgressSnapshot | undefined> => {
  const db = await getDb();
  const rows = mode
    ? ((await db.transaction(PROGRESS_STORE).store.index("by_mode").getAll(mode)) as PuzzleProgressSnapshot[])
    : ((await db.getAll(PROGRESS_STORE)) as PuzzleProgressSnapshot[]);

  return sortPuzzleProgressSnapshots(rows)[0];
};

export const getAllPuzzleProgress = async (): Promise<PuzzleProgressSnapshot[]> => {
  const db = await getDb();
  const rows = (await db.getAll(PROGRESS_STORE)) as PuzzleProgressSnapshot[];
  return sortPuzzleProgressSnapshots(rows);
};

export const clearPuzzleProgress = async (id: string): Promise<void> => {
  const db = await getDb();
  await db.delete(PROGRESS_STORE, id);
};

export const clearPuzzleProgressByMode = async (mode: PuzzleProgressSnapshot["mode"]): Promise<void> => {
  const db = await getDb();
  const tx = db.transaction(PROGRESS_STORE, "readwrite");
  const rows = (await tx.store.index("by_mode").getAll(mode)) as PuzzleProgressSnapshot[];

  for (const row of rows) {
    await tx.store.delete(row.id);
  }

  await tx.done;
};

export const getDailyActivityByDate = async (date: string): Promise<ActivityRecord | undefined> => {
  const db = await getDb();
  const index = db.transaction(DAILY_STORE).store.index("by_date");
  const row = await index.get(date);
  return decodeActivityRecord(row) ?? undefined;
};

export const getAllDailyActivities = async (): Promise<ActivityRecord[]> => {
  const db = await getDb();
  const rows = await db.getAll(DAILY_STORE);
  return decodeActivityRecords(rows).sort((a, b) => a.date.localeCompare(b.date));
};

export const getPracticeActivitiesByDate = async (date: string): Promise<ActivityRecord[]> => {
  const db = await getDb();
  const index = db.transaction(PRACTICE_STORE).store.index("by_date");
  const rows = await index.getAll(date);
  return decodeActivityRecords(rows).sort((a, b) => a.completedAt.localeCompare(b.completedAt));
};

export const getAllPracticeActivities = async (): Promise<ActivityRecord[]> => {
  const db = await getDb();
  const rows = await db.getAll(PRACTICE_STORE);
  return decodeActivityRecords(rows).sort((a, b) => a.completedAt.localeCompare(b.completedAt));
};

export const getAllActivities = async (): Promise<ActivityRecord[]> => {
  const [daily, practice] = await Promise.all([getAllDailyActivities(), getAllPracticeActivities()]);
  return [...daily, ...practice].sort((a, b) => a.completedAt.localeCompare(b.completedAt));
};

export const getUnsyncedDailyActivities = async (): Promise<ActivityRecord[]> => {
  const daily = await getAllDailyActivities();
  return daily.filter((item) => item.mode === "daily" && !item.synced && item.solved);
};

export const markDailyActivitiesSynced = async (ids: string[]): Promise<void> => {
  if (!ids.length) {
    return;
  }

  const db = await getDb();
  const tx = db.transaction(DAILY_STORE, "readwrite");
  for (const id of ids) {
    const row = await tx.store.get(id);
    const decoded = decodeActivityRecord(row);
    if (decoded) {
      decoded.synced = true;
      await tx.store.put(encodeActivityRecord(decoded));
    }
  }
  await tx.done;
};

export const getAvailableYears = async (): Promise<number[]> => {
  const rows = await getAllActivities();
  const years = new Set(rows.map((item) => Number(item.date.slice(0, 4))));
  return Array.from(years).sort((a, b) => a - b);
};

export const getPracticeSolvedCountByDate = async (date: string): Promise<number> => {
  const rows = await getPracticeActivitiesByDate(date);
  return rows.filter((row) => row.solved).length;
};

export const getDailyHintQuota = async (dateKey: string): Promise<HintQuotaState> => {
  const meta = await getPlayerMeta(dateKey);
  return toHintQuotaState(meta);
};

export const consumeDailyHint = async (dateKey: string): Promise<HintQuotaState> => {
  const db = await getDb();
  const tx = db.transaction(META_STORE, "readwrite");
  const existing = ((await tx.store.get(PLAYER_META_KEY)) as PlayerMeta | undefined) ?? createDefaultMeta(dateKey);
  const normalized = normalizeMetaForDate(existing, dateKey);

  if (normalized.hintsUsed < DAILY_HINT_LIMIT) {
    normalized.hintsUsed += 1;
  }

  await tx.store.put(normalized);
  await tx.done;
  return toHintQuotaState(normalized);
};

export const getBestSprintScore = async (): Promise<number> => {
  const meta = await getPlayerMeta();
  return meta.bestSprintScore;
};

export const updateBestSprintScore = async (score: number): Promise<number> => {
  const db = await getDb();
  const tx = db.transaction(META_STORE, "readwrite");
  const existing = ((await tx.store.get(PLAYER_META_KEY)) as PlayerMeta | undefined) ?? createDefaultMeta();
  const next = {
    ...existing,
    bestSprintScore: Math.max(existing.bestSprintScore, score)
  } satisfies PlayerMeta;

  await tx.store.put(next);
  await tx.done;
  return next.bestSprintScore;
};

export const putSeedEnvelopes = async (envelopes: ServerDailySeedEnvelope[]): Promise<void> => {
  if (envelopes.length === 0) {
    return;
  }

  const db = await getDb();
  const tx = db.transaction(SEED_STORE, "readwrite");
  for (const envelope of envelopes) {
    await tx.store.put(envelope);
  }
  await tx.done;
};

export const getSeedEnvelope = async (dateKey: string): Promise<ServerDailySeedEnvelope | undefined> => {
  const db = await getDb();
  return (await db.get(SEED_STORE, dateKey)) as ServerDailySeedEnvelope | undefined;
};

export const hasMergedLocalHistory = async (userId: string): Promise<boolean> => {
  const meta = await getPlayerMeta();
  return meta.lastMergedUserId === userId;
};

export const markLocalHistoryMerged = async (userId: string): Promise<void> => {
  const db = await getDb();
  const tx = db.transaction(META_STORE, "readwrite");
  const existing = ((await tx.store.get(PLAYER_META_KEY)) as PlayerMeta | undefined) ?? createDefaultMeta();
  const next: PlayerMeta = {
    ...existing,
    lastMergedUserId: userId,
    lastMergedAt: new Date().toISOString()
  };
  await tx.store.put(next);
  await tx.done;
};

export const unlockAchievements = async (events: AchievementEvent[]): Promise<void> => {
  if (!events.length) {
    return;
  }

  const db = await getDb();
  const tx = db.transaction(ACHIEVEMENTS_STORE, "readwrite");

  for (const event of events) {
    const current = (await tx.store.get(event.type)) as AchievementState | undefined;
    if (current) {
      current.count += 1;
      await tx.store.put(current);
    } else {
      await tx.store.put({
        type: event.type,
        unlockedAt: event.unlockedAt,
        count: 1
      } satisfies AchievementState);
    }
  }

  await tx.done;
};

export const getUnlockedAchievements = async (): Promise<AchievementState[]> => {
  const db = await getDb();
  const rows = (await db.getAll(ACHIEVEMENTS_STORE)) as AchievementState[];
  return rows.sort((a, b) => a.unlockedAt.localeCompare(b.unlockedAt));
};
