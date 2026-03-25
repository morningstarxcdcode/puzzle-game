import type { SyncAdapterV2, SyncEntryV2, SyncRequestMeta, SyncResponseV2 } from "./types";

export class MockSyncAdapterV2 implements SyncAdapterV2 {
  async pushDailyScores(entries: SyncEntryV2[], _meta: SyncRequestMeta): Promise<SyncResponseV2> {
    void _meta;
    await new Promise((resolve) => {
      setTimeout(resolve, 140);
    });

    const successIds: string[] = [];
    const rejectedIds: string[] = [];

    for (const entry of entries) {
      if (entry.score < 0 || entry.timeTaken <= 0) {
        rejectedIds.push(entry.id);
      } else {
        successIds.push(entry.id);
      }
    }

    return { successIds, rejectedIds };
  }
}

export const mockSyncAdapter = new MockSyncAdapterV2();
