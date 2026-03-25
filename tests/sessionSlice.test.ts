import { configureStore } from "@reduxjs/toolkit";
import sessionReducer, { fetchSession, logoutSession, mergeLocalHistory } from "../src/store/sessionSlice";
import { apiRequest } from "../src/lib/api";
import { dbApi } from "../src/features/sync/clientGateway";
import type { ActivityRecord, ServerSession } from "../src/features/sync/types";

jest.mock("../src/lib/api", () => ({
  apiRequest: jest.fn(),
  buildApiUrl: (path: string) => path
}));

jest.mock("../src/features/sync/clientGateway", () => ({
  dbApi: {
    getAllDailyActivities: jest.fn(),
    getBestSprintScore: jest.fn(),
    hasMergedLocalHistory: jest.fn(),
    markLocalHistoryMerged: jest.fn()
  }
}));

const mockedApiRequest = apiRequest as jest.MockedFunction<typeof apiRequest>;
const mockedDbApi = dbApi as jest.Mocked<typeof dbApi>;

const createStore = () =>
  configureStore({
    reducer: {
      session: sessionReducer
    }
  });

const buildActivity = (overrides: Partial<ActivityRecord> = {}): ActivityRecord => ({
  id: "daily-1",
  date: "2026-03-08",
  mode: "daily",
  puzzleId: "puzzle-1",
  solved: true,
  score: 132,
  timeTaken: 48,
  attempts: 1,
  hintUsed: false,
  difficulty: 2,
  synced: false,
  completedAt: "2026-03-08T10:00:00.000Z",
  isPerfect: true,
  achievementEvents: [],
  seedSignature: "seed-signature",
  verified: true,
  ...overrides
});

const authenticatedSession: ServerSession = {
  authAvailable: true,
  authenticated: true,
  mode: "user",
  user: {
    id: "user-1",
    name: "Ada Lovelace",
    email: "ada@example.com",
    image: null
  },
  stats: {
    totalSolved: 12,
    averageScore: 121,
    averageTimeTaken: 55,
    bestSprintScore: 190,
    currentStreak: 4,
    bestStreak: 9
  }
};

beforeEach(() => {
  mockedApiRequest.mockReset();
  mockedDbApi.getAllDailyActivities.mockReset();
  mockedDbApi.getBestSprintScore.mockReset();
  mockedDbApi.hasMergedLocalHistory.mockReset();
  mockedDbApi.markLocalHistoryMerged.mockReset();
});

describe("session slice", () => {
  test("loads the current authenticated session", async () => {
    mockedApiRequest.mockResolvedValueOnce(authenticatedSession);

    const store = createStore();
    await store.dispatch(fetchSession());

    expect(mockedApiRequest).toHaveBeenCalledWith("/api/v1/auth/session");
    expect(store.getState().session).toMatchObject({
      status: "ready",
      authenticated: true,
      mode: "user",
      user: {
        id: "user-1"
      }
    });
  });

  test("logs out and refreshes guest mode state", async () => {
    mockedApiRequest
      .mockResolvedValueOnce({ ok: true })
      .mockResolvedValueOnce({
        authAvailable: true,
        authenticated: false,
        mode: "guest"
      });

    const store = createStore();
    await store.dispatch(logoutSession());

    expect(mockedApiRequest).toHaveBeenNthCalledWith(1, "/api/v1/auth/logout", {
      method: "POST"
    });
    expect(mockedApiRequest).toHaveBeenNthCalledWith(2, "/api/v1/auth/session");
    expect(store.getState().session).toMatchObject({
      status: "ready",
      authenticated: false,
      mode: "guest"
    });
  });

  test("merges solved local history into the signed-in profile", async () => {
    mockedDbApi.hasMergedLocalHistory.mockResolvedValueOnce(false);
    mockedDbApi.getAllDailyActivities.mockResolvedValueOnce([
      buildActivity(),
      buildActivity({ id: "daily-2", solved: false, score: 0, timeTaken: 0 })
    ]);
    mockedDbApi.getBestSprintScore.mockResolvedValueOnce(220);
    mockedDbApi.markLocalHistoryMerged.mockResolvedValueOnce(undefined);
    mockedApiRequest.mockResolvedValueOnce({
      successIds: ["daily-1"],
      rejectedIds: [],
      mergedSprintScore: 220
    });

    const store = createStore();
    await store.dispatch(mergeLocalHistory("user-1"));

    expect(mockedApiRequest).toHaveBeenCalledWith("/api/v1/account/merge-local-history", {
      method: "POST",
      bodyJson: {
        bestSprintScore: 220,
        entries: [
          {
            id: "daily-1",
            date: "2026-03-08",
            score: 132,
            timeTaken: 48,
            difficulty: 2,
            attempts: 1,
            hintUsed: false,
            seedSignature: "seed-signature"
          }
        ]
      }
    });
    expect(mockedDbApi.markLocalHistoryMerged).toHaveBeenCalledWith("user-1");
    expect(store.getState().session).toMatchObject({
      mergeStatus: "complete",
      mergeMessage: "Merged 1 local daily results into your cloud profile."
    });
  });

  test("skips merge work when the local history was already merged", async () => {
    mockedDbApi.hasMergedLocalHistory.mockResolvedValueOnce(true);

    const store = createStore();
    await store.dispatch(mergeLocalHistory("user-1"));

    expect(mockedApiRequest).not.toHaveBeenCalled();
    expect(store.getState().session).toMatchObject({
      mergeStatus: "complete",
      mergeMessage: "Local history is already merged."
    });
  });

  test("marks an empty local history as merged without calling the API", async () => {
    mockedDbApi.hasMergedLocalHistory.mockResolvedValueOnce(false);
    mockedDbApi.getAllDailyActivities.mockResolvedValueOnce([]);
    mockedDbApi.getBestSprintScore.mockResolvedValueOnce(0);
    mockedDbApi.markLocalHistoryMerged.mockResolvedValueOnce(undefined);

    const store = createStore();
    await store.dispatch(mergeLocalHistory("user-1"));

    expect(mockedApiRequest).not.toHaveBeenCalled();
    expect(mockedDbApi.markLocalHistoryMerged).toHaveBeenCalledWith("user-1");
    expect(store.getState().session).toMatchObject({
      mergeStatus: "complete",
      mergeMessage: "Local history is already merged."
    });
  });

  test("stores fetch errors when loading the session fails", async () => {
    mockedApiRequest.mockRejectedValueOnce(new Error("Session down"));

    const store = createStore();
    await store.dispatch(fetchSession());

    expect(store.getState().session).toMatchObject({
      status: "error",
      error: "Session down"
    });
  });

  test("stores logout errors when sign-out fails", async () => {
    mockedApiRequest.mockRejectedValueOnce(new Error("Logout down"));

    const store = createStore();
    await store.dispatch(logoutSession());

    expect(store.getState().session).toMatchObject({
      status: "error",
      error: "Logout down"
    });
  });

  test("stores merge errors when the merge request fails", async () => {
    mockedDbApi.hasMergedLocalHistory.mockResolvedValueOnce(false);
    mockedDbApi.getAllDailyActivities.mockResolvedValueOnce([buildActivity()]);
    mockedDbApi.getBestSprintScore.mockResolvedValueOnce(10);
    mockedApiRequest.mockRejectedValueOnce(new Error("Merge down"));

    const store = createStore();
    await store.dispatch(mergeLocalHistory("user-1"));

    expect(store.getState().session).toMatchObject({
      mergeStatus: "error",
      mergeMessage: "Merge down"
    });
  });

  test("preserves merge messaging when the same signed-in user refreshes", () => {
    const readyState = sessionReducer(
      undefined,
      fetchSession.fulfilled(
        {
          ...authenticatedSession
        },
        "request-1"
      )
    );

    const withMergeMessage = {
      ...readyState,
      mergeStatus: "complete" as const,
      mergeMessage: "Merged 1 local daily results into your cloud profile."
    };

    const nextState = sessionReducer(
      withMergeMessage,
      fetchSession.fulfilled(
        {
          ...authenticatedSession,
          stats: {
            ...authenticatedSession.stats!,
            totalSolved: 13
          }
        },
        "request-2"
      )
    );

    expect(nextState.mergeMessage).toBe("Merged 1 local daily results into your cloud profile.");
    expect(nextState.stats?.totalSolved).toBe(13);
  });

  test("falls back to generic error copy when reducer actions have no message", () => {
    const fetchErrorState = sessionReducer(undefined, {
      type: fetchSession.rejected.type,
      error: {}
    } as never);
    const logoutErrorState = sessionReducer(undefined, {
      type: logoutSession.rejected.type,
      error: {}
    } as never);
    const mergeErrorState = sessionReducer(undefined, {
      type: mergeLocalHistory.rejected.type,
      error: {}
    } as never);

    expect(fetchErrorState.error).toBe("Unable to load session");
    expect(logoutErrorState.error).toBe("Unable to log out");
    expect(mergeErrorState.mergeMessage).toBe("Unable to merge local history");
  });
});
