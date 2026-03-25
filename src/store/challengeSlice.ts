import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { apiRequest } from "../lib/api";
import type { ChallengeRecord } from "../features/sync/types";

type CreateChallengeResponse = {
  code: string;
  url: string;
  challenge: ChallengeRecord;
};

type ChallengeState = {
  status: "idle" | "loading" | "ready" | "error";
  createStatus: "idle" | "loading" | "ready" | "error";
  challenge?: ChallengeRecord;
  createUrl?: string;
  error?: string;
  createError?: string;
};

const initialState: ChallengeState = {
  status: "idle",
  createStatus: "idle"
};

export const fetchChallenge = createAsyncThunk("challenge/fetch", async (code: string) => {
  return apiRequest<ChallengeRecord>(`/api/v1/challenges/${encodeURIComponent(code)}`);
});

export const createChallenge = createAsyncThunk("challenge/create", async (date: string) => {
  return apiRequest<CreateChallengeResponse>("/api/v1/challenges", {
    method: "POST",
    bodyJson: { date }
  });
});

const challengeSlice = createSlice({
  name: "challenge",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchChallenge.pending, (state) => {
        state.status = "loading";
        state.error = undefined;
      })
      .addCase(fetchChallenge.fulfilled, (state, action) => {
        state.status = "ready";
        state.challenge = action.payload;
      })
      .addCase(fetchChallenge.rejected, (state, action) => {
        state.status = "error";
        state.error = action.error.message ?? "Unable to load challenge";
      })
      .addCase(createChallenge.pending, (state) => {
        state.createStatus = "loading";
        state.createError = undefined;
      })
      .addCase(createChallenge.fulfilled, (state, action) => {
        state.createStatus = "ready";
        state.createUrl = action.payload.url;
        state.challenge = action.payload.challenge;
      })
      .addCase(createChallenge.rejected, (state, action) => {
        state.createStatus = "error";
        state.createError = action.error.message ?? "Unable to create challenge";
      });
  }
});

export default challengeSlice.reducer;
