import { configureStore } from "@reduxjs/toolkit";
import { render, screen } from "@testing-library/react";
import { waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import challengeReducer from "../src/store/challengeSlice";
import leaderboardReducer from "../src/store/leaderboardSlice";
import sessionReducer from "../src/store/sessionSlice";
import { AccountPage } from "../src/pages/AccountPage";
import { dbApi } from "../src/features/sync/clientGateway";
import { getTodayDateKey } from "../src/lib/date";
import { apiRequest } from "../src/lib/api";

jest.mock("../src/lib/api", () => ({
  apiRequest: jest.fn(),
  buildApiUrl: (path: string) => `https://api.example${path}`
}));

jest.mock("../src/features/sync/clientGateway", () => ({
  dbApi: {
    getAllActivities: jest.fn(),
    getAllDailyActivities: jest.fn(),
    getBestSprintScore: jest.fn()
  }
}));

const mockedDbApi = dbApi as jest.Mocked<typeof dbApi>;
const mockedApiRequest = apiRequest as jest.MockedFunction<typeof apiRequest>;
type SessionState = ReturnType<typeof sessionReducer>;

const createStore = (sessionState: SessionState) =>
  configureStore({
    reducer: {
      session: sessionReducer,
      leaderboard: leaderboardReducer,
      challenge: challengeReducer
    },
    preloadedState: {
      session: sessionState
    }
  });

beforeEach(() => {
  mockedDbApi.getAllActivities.mockReset();
  mockedDbApi.getAllDailyActivities.mockReset();
  mockedDbApi.getBestSprintScore.mockReset();
  mockedApiRequest.mockReset();
});

describe("AccountPage", () => {
  test("shows guest mode copy and Google sign-in when auth is available", async () => {
    const today = getTodayDateKey();
    mockedDbApi.getAllActivities.mockResolvedValueOnce([
      {
        id: "local-1",
        date: today,
        mode: "daily",
        puzzleId: "puzzle-1",
        solved: true,
        score: 110,
        timeTaken: 40,
        attempts: 1,
        hintUsed: false,
        difficulty: 2,
        synced: false,
        completedAt: `${today}T10:00:00.000Z`,
        isPerfect: true,
        achievementEvents: []
      }
    ]);
    mockedDbApi.getBestSprintScore.mockResolvedValueOnce(205);
    mockedDbApi.getAllDailyActivities.mockResolvedValueOnce([
      {
        id: "daily-1",
        date: today,
        mode: "daily",
        puzzleId: "puzzle-1",
        solved: true,
        score: 110,
        timeTaken: 40,
        attempts: 1,
        hintUsed: false,
        difficulty: 2,
        synced: false,
        completedAt: `${today}T10:00:00.000Z`,
        isPerfect: true,
        achievementEvents: []
      }
    ]);

    render(
      <Provider
        store={createStore({
          status: "ready",
          mergeStatus: "idle",
          authAvailable: true,
          authenticated: false,
          mode: "guest"
        })}
      >
        <AccountPage />
      </Provider>
    );

    expect(await screen.findByText(/playing as a guest/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /sign in with google/i })).toHaveAttribute(
      "href",
      expect.stringContaining("/api/v1/auth/signin/google")
    );
    await waitFor(() => {
      expect(screen.getByText(/unsynced daily results:\s*1/i)).toBeInTheDocument();
      expect(screen.getByText(/best sprint:\s*205/i)).toBeInTheDocument();
    });
  });

  test("shows signed-in profile and cloud stats", async () => {
    mockedDbApi.getAllActivities.mockResolvedValue([]);
    mockedDbApi.getBestSprintScore.mockResolvedValue(0);
    mockedDbApi.getAllDailyActivities.mockResolvedValue([]);
    mockedApiRequest
      .mockResolvedValueOnce({
        authAvailable: true,
        authenticated: true,
        mode: "user",
        user: {
          id: "user-1",
          name: "Ada Lovelace",
          email: "ada@example.com",
          image: "https://example.com/avatar.png"
        },
        stats: {
          totalSolved: 12,
          averageScore: 118,
          averageTimeTaken: 52,
          bestSprintScore: 200,
          currentStreak: 5,
          bestStreak: 9
        }
      })
      .mockResolvedValueOnce({ ok: true })
      .mockResolvedValueOnce({
        authAvailable: true,
        authenticated: false,
        mode: "guest"
      });
    const user = userEvent.setup();

    render(
      <Provider
        store={createStore({
          status: "ready",
          mergeStatus: "complete",
          authAvailable: true,
          authenticated: true,
          mode: "user",
          user: {
            id: "user-1",
            name: "Ada Lovelace",
            email: "ada@example.com",
            image: "https://example.com/avatar.png"
          },
          stats: {
            totalSolved: 12,
            averageScore: 118,
            averageTimeTaken: 52,
            bestSprintScore: 200,
            currentStreak: 5,
            bestStreak: 9
          },
          mergeMessage: "Merged 3 local daily results into your cloud profile."
        })}
      >
        <AccountPage />
      </Provider>
    );

    expect(await screen.findByText("Ada Lovelace")).toBeInTheDocument();
    expect(screen.getByText("ada@example.com")).toBeInTheDocument();
    expect(screen.getByText(/total solved: 12/i)).toBeInTheDocument();
    expect(screen.getByText(/average time: 52s/i)).toBeInTheDocument();
    expect(screen.getByText(/merged 3 local daily results into your cloud profile/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /sign out/i })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /refresh status/i }));
    await user.click(screen.getByRole("button", { name: /sign out/i }));

    expect(mockedApiRequest).toHaveBeenCalledWith("/api/v1/auth/session");
    expect(mockedApiRequest).toHaveBeenCalledWith("/api/v1/auth/logout", {
      method: "POST"
    });
  });

  test("shows a configuration message when auth is unavailable", async () => {
    mockedDbApi.getAllActivities.mockResolvedValueOnce([]);
    mockedDbApi.getBestSprintScore.mockResolvedValueOnce(0);
    mockedDbApi.getAllDailyActivities.mockResolvedValueOnce([]);

    render(
      <Provider
        store={createStore({
          status: "ready",
          mergeStatus: "idle",
          authAvailable: false,
          authenticated: false,
          mode: "guest"
        })}
      >
        <AccountPage />
      </Provider>
    );

    expect(await screen.findByText(/google auth is not configured yet/i)).toBeInTheDocument();
  });
});
