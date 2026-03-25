import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { dbApi } from "../features/sync/clientGateway";
import { apiRequest } from "../lib/api";
import type { ServerSession } from "../features/sync/types";

type MergeResult = {
  skipped?: boolean;
  successIds: string[];
  rejectedIds: string[];
  mergedSprintScore?: number;
};

type SessionState = {
  status: "idle" | "loading" | "ready" | "error";
  mergeStatus: "idle" | "loading" | "complete" | "error";
  authAvailable: boolean;
  authenticated: boolean;
  mode: "guest" | "user";
  user?: ServerSession["user"];
  stats?: ServerSession["stats"];
  error?: string;
  mergeMessage?: string;
};

const initialState: SessionState = {
  status: "idle",
  mergeStatus: "idle",
  authAvailable: false,
  authenticated: false,
  mode: "guest"
};

const applySessionPayload = (state: SessionState, payload: ServerSession): void => {
  const previousUserId = state.user?.id;
  const nextUserId = payload.user?.id;

  state.status = "ready";
  state.authAvailable = payload.authAvailable;
  state.authenticated = payload.authenticated;
  state.mode = payload.mode;
  state.user = payload.user;
  state.stats = payload.stats;
  state.error = undefined;

  if (previousUserId !== nextUserId) {
    state.mergeStatus = "idle";
    state.mergeMessage = undefined;
  }
};

export const fetchSession = createAsyncThunk("session/fetch", async () => {
  return apiRequest<ServerSession>("/api/v1/auth/session");
});

export const logoutSession = createAsyncThunk("session/logout", async () => {
  await apiRequest<{ ok: boolean }>("/api/v1/auth/logout", {
    method: "POST"
  });
  return apiRequest<ServerSession>("/api/v1/auth/session");
});

export const mergeLocalHistory = createAsyncThunk("session/mergeLocalHistory", async (userId: string) => {
  const alreadyMerged = await dbApi.hasMergedLocalHistory(userId);
  if (alreadyMerged) {
    return {
      skipped: true,
      successIds: [],
      rejectedIds: []
    } satisfies MergeResult;
  }

  const [entries, bestSprintScore] = await Promise.all([dbApi.getAllDailyActivities(), dbApi.getBestSprintScore()]);
  const solvedDailyEntries = entries.filter((entry) => entry.solved);

  if (solvedDailyEntries.length === 0 && bestSprintScore === 0) {
    await dbApi.markLocalHistoryMerged(userId);
    return {
      skipped: true,
      successIds: [],
      rejectedIds: []
    } satisfies MergeResult;
  }

  const response = await apiRequest<MergeResult>("/api/v1/account/merge-local-history", {
    method: "POST",
    bodyJson: {
      bestSprintScore,
      entries: solvedDailyEntries.map((entry) => ({
        id: entry.id,
        date: entry.date,
        score: entry.score,
        timeTaken: entry.timeTaken,
        difficulty: entry.difficulty,
        attempts: entry.attempts,
        hintUsed: entry.hintUsed,
        seedSignature: entry.seedSignature
      }))
    }
  });

  await dbApi.markLocalHistoryMerged(userId);
  return response;
});

const sessionSlice = createSlice({
  name: "session",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchSession.pending, (state) => {
        state.status = "loading";
        state.error = undefined;
      })
      .addCase(fetchSession.fulfilled, (state, action) => {
        applySessionPayload(state, action.payload);
      })
      .addCase(fetchSession.rejected, (state, action) => {
        state.status = "error";
        state.error = action.error.message ?? "Unable to load session";
      })
      .addCase(logoutSession.fulfilled, (state, action) => {
        applySessionPayload(state, action.payload);
      })
      .addCase(logoutSession.rejected, (state, action) => {
        state.status = "error";
        state.error = action.error.message ?? "Unable to log out";
      })
      .addCase(mergeLocalHistory.pending, (state) => {
        state.mergeStatus = "loading";
        state.mergeMessage = undefined;
      })
      .addCase(mergeLocalHistory.fulfilled, (state, action) => {
        state.mergeStatus = "complete";
        state.mergeMessage = action.payload.skipped
          ? "Local history is already merged."
          : `Merged ${action.payload.successIds.length} local daily results into your cloud profile.`;
      })
      .addCase(mergeLocalHistory.rejected, (state, action) => {
        state.mergeStatus = "error";
        state.mergeMessage = action.error.message ?? "Unable to merge local history";
      });
  }
});

export default sessionSlice.reducer;
