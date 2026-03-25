import { SYNC_BATCH_SIZE, shouldSyncNow } from "../src/features/sync/syncBatch";

describe("sync batch", () => {
  test("syncs once batch threshold is reached", () => {
    expect(shouldSyncNow(SYNC_BATCH_SIZE - 1)).toBe(false);
    expect(shouldSyncNow(SYNC_BATCH_SIZE)).toBe(true);
  });

  test("force flag syncs any pending item", () => {
    expect(shouldSyncNow(1, true)).toBe(true);
    expect(shouldSyncNow(0, true)).toBe(false);
  });
});
