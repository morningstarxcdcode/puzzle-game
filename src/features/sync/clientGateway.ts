import type {
  AchievementEvent,
  ActivityRecord,
  PuzzleProgressSnapshot,
  PuzzleProgressSnapshotInput,
  ServerDailySeedEnvelope
} from "./types";

let dbModulePromise: Promise<typeof import("./db")> | null = null;
let syncModulePromise: Promise<typeof import("./syncService")> | null = null;

const loadDb = async (): Promise<typeof import("./db")> => {
  if (!dbModulePromise) {
    dbModulePromise = import("./db");
  }
  return dbModulePromise;
};

const loadSync = async (): Promise<typeof import("./syncService")> => {
  if (!syncModulePromise) {
    syncModulePromise = import("./syncService");
  }
  return syncModulePromise;
};

export const dbApi = {
  upsertDailyActivity: async (activity: ActivityRecord): Promise<void> => {
    const db = await loadDb();
    await db.upsertDailyActivity(activity);
  },
  addPracticeActivity: async (activity: ActivityRecord): Promise<void> => {
    const db = await loadDb();
    await db.addPracticeActivity(activity);
  },
  savePuzzleProgress: async (snapshot: PuzzleProgressSnapshotInput): Promise<PuzzleProgressSnapshot> => {
    const db = await loadDb();
    return db.savePuzzleProgress(snapshot);
  },
  getPuzzleProgress: async (id: string): Promise<PuzzleProgressSnapshot | undefined> => {
    const db = await loadDb();
    return db.getPuzzleProgress(id);
  },
  getLatestPuzzleProgress: async (mode?: PuzzleProgressSnapshot["mode"]): Promise<PuzzleProgressSnapshot | undefined> => {
    const db = await loadDb();
    return db.getLatestPuzzleProgress(mode);
  },
  getAllPuzzleProgress: async (): Promise<PuzzleProgressSnapshot[]> => {
    const db = await loadDb();
    return db.getAllPuzzleProgress();
  },
  clearPuzzleProgress: async (id: string): Promise<void> => {
    const db = await loadDb();
    await db.clearPuzzleProgress(id);
  },
  clearPuzzleProgressByMode: async (mode: PuzzleProgressSnapshot["mode"]): Promise<void> => {
    const db = await loadDb();
    await db.clearPuzzleProgressByMode(mode);
  },
  getDailyActivityByDate: async (date: string): Promise<ActivityRecord | undefined> => {
    const db = await loadDb();
    return db.getDailyActivityByDate(date);
  },
  getAllActivities: async (): Promise<ActivityRecord[]> => {
    const db = await loadDb();
    return db.getAllActivities();
  },
  getAllDailyActivities: async (): Promise<ActivityRecord[]> => {
    const db = await loadDb();
    return db.getAllDailyActivities();
  },
  getAvailableYears: async (): Promise<number[]> => {
    const db = await loadDb();
    return db.getAvailableYears();
  },
  getPracticeSolvedCountByDate: async (date: string): Promise<number> => {
    const db = await loadDb();
    return db.getPracticeSolvedCountByDate(date);
  },
  getUnlockedAchievements: async () => {
    const db = await loadDb();
    return db.getUnlockedAchievements();
  },
  getDailyHintQuota: async (date: string) => {
    const db = await loadDb();
    return db.getDailyHintQuota(date);
  },
  consumeDailyHint: async (date: string) => {
    const db = await loadDb();
    return db.consumeDailyHint(date);
  },
  getBestSprintScore: async () => {
    const db = await loadDb();
    return db.getBestSprintScore();
  },
  updateBestSprintScore: async (score: number) => {
    const db = await loadDb();
    return db.updateBestSprintScore(score);
  },
  putSeedEnvelopes: async (envelopes: ServerDailySeedEnvelope[]) => {
    const db = await loadDb();
    await db.putSeedEnvelopes(envelopes);
  },
  getSeedEnvelope: async (date: string) => {
    const db = await loadDb();
    return db.getSeedEnvelope(date);
  },
  hasMergedLocalHistory: async (userId: string) => {
    const db = await loadDb();
    return db.hasMergedLocalHistory(userId);
  },
  markLocalHistoryMerged: async (userId: string) => {
    const db = await loadDb();
    await db.markLocalHistoryMerged(userId);
  },
  unlockAchievements: async (events: AchievementEvent[]): Promise<void> => {
    const db = await loadDb();
    await db.unlockAchievements(events);
  }
};

export const syncApi = {
  flushUnsyncedActivities: async (force = false) => {
    const sync = await loadSync();
    return sync.flushUnsyncedActivities(undefined, force);
  }
};
