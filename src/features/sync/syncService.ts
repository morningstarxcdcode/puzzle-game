import { getUnsyncedDailyActivities, markDailyActivitiesSynced } from "./db";
import { httpSyncAdapter } from "./httpSyncAdapter";
import { shouldSyncNow } from "./syncBatch";
import type { SyncAdapterV2, SyncRequestMeta, SyncResponseV2 } from "./types";

const wait = async (ms: number): Promise<void> => {
  await new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
};

const withRetry = async (
  attempt: () => Promise<SyncResponseV2>,
  maxAttempts = 3
): Promise<SyncResponseV2> => {
  let tries = 0;
  while (tries < maxAttempts) {
    tries += 1;
    try {
      return await attempt();
    } catch (error) {
      if (tries >= maxAttempts) {
        throw error;
      }
      await wait(250 * 2 ** (tries - 1));
    }
  }

  return { successIds: [], rejectedIds: [] };
};

const getSyncMeta = (): SyncRequestMeta => ({
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  deviceDate: new Date().toISOString(),
  appVersion: "2.0.0"
});

export const flushUnsyncedActivities = async (
  adapter: SyncAdapterV2 = httpSyncAdapter,
  force = false
): Promise<{ synced: number; attempted: number; rejected: number }> => {
  const pending = await getUnsyncedDailyActivities();
  if (!shouldSyncNow(pending.length, force)) {
    return {
      synced: 0,
      attempted: pending.length,
      rejected: 0
    };
  }

  const payload = pending.map((row) => ({
    id: row.id,
    date: row.date,
    score: row.score,
    timeTaken: row.timeTaken,
    difficulty: row.difficulty,
    attempts: row.attempts,
    hintUsed: row.hintUsed,
    seedSignature: row.seedSignature
  }));

  const result = await withRetry(() => adapter.pushDailyScores(payload, getSyncMeta()));
  await markDailyActivitiesSynced(result.successIds);

  return {
    synced: result.successIds.length,
    attempted: payload.length,
    rejected: result.rejectedIds.length
  };
};
