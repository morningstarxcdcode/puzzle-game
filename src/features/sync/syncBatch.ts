export const SYNC_BATCH_SIZE = 5;

export const shouldSyncNow = (pendingCount: number, force = false): boolean => {
  if (force) {
    return pendingCount > 0;
  }
  return pendingCount >= SYNC_BATCH_SIZE;
};
