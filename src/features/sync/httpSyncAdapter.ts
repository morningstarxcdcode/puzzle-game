import { apiRequest } from "../../lib/api";
import type { SyncAdapterV2, SyncEntryV2, SyncRequestMeta, SyncResponseV2 } from "./types";

export class HttpSyncAdapter implements SyncAdapterV2 {
  async pushDailyScores(entries: SyncEntryV2[], meta: SyncRequestMeta): Promise<SyncResponseV2> {
    return apiRequest<SyncResponseV2>("/api/v1/sync/daily-scores", {
      method: "POST",
      bodyJson: {
        timezone: meta.timezone,
        deviceDate: meta.deviceDate,
        appVersion: meta.appVersion,
        entries
      }
    });
  }
}

export const httpSyncAdapter = new HttpSyncAdapter();
