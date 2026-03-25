import { configureStore } from "@reduxjs/toolkit";
import challengeReducer from "./challengeSlice";
import leaderboardReducer from "./leaderboardSlice";
import sessionReducer from "./sessionSlice";

export const store = configureStore({
  reducer: {
    session: sessionReducer,
    leaderboard: leaderboardReducer,
    challenge: challengeReducer
  }
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
