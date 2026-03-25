import { createAsyncThunk, createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { LeaderboardEntry } from "../features/sync/types";
import { apiRequest } from "../lib/api";
import { getTodayDateKey } from "../lib/date";

type LeaderboardState = {
  status: "idle" | "loading" | "ready" | "error";
  selectedDate: string;
  entries: LeaderboardEntry[];
  error?: string;
};

const initialState: LeaderboardState = {
  status: "idle",
  selectedDate: getTodayDateKey(),
  entries: []
};

export const fetchLeaderboard = createAsyncThunk("leaderboard/fetch", async (date: string) => {
  return apiRequest<{ entries: LeaderboardEntry[] }>(
    `/api/v1/leaderboard/daily?date=${encodeURIComponent(date)}&limit=100`
  );
});

const leaderboardSlice = createSlice({
  name: "leaderboard",
  initialState,
  reducers: {
    setSelectedDate(state, action: PayloadAction<string>) {
      state.selectedDate = action.payload;
    }
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchLeaderboard.pending, (state) => {
        state.status = "loading";
        state.error = undefined;
      })
      .addCase(fetchLeaderboard.fulfilled, (state, action) => {
        state.status = "ready";
        state.entries = action.payload.entries;
      })
      .addCase(fetchLeaderboard.rejected, (state, action) => {
        state.status = "error";
        state.error = action.error.message ?? "Unable to load leaderboard";
      });
  }
});

export const { setSelectedDate } = leaderboardSlice.actions;
export default leaderboardSlice.reducer;
