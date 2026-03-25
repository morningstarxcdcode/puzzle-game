import { configureStore } from "@reduxjs/toolkit";
import { fireEvent } from "@testing-library/react";
import { render, screen, within } from "@testing-library/react";
import { Provider } from "react-redux";
import challengeReducer from "../src/store/challengeSlice";
import leaderboardReducer from "../src/store/leaderboardSlice";
import sessionReducer from "../src/store/sessionSlice";
import { LeaderboardPage } from "../src/pages/LeaderboardPage";
import { apiRequest } from "../src/lib/api";
import { getTodayDateKey } from "../src/lib/date";

jest.mock("../src/lib/api", () => ({
  apiRequest: jest.fn(),
  buildApiUrl: (path: string) => `https://api.example${path}`
}));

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
  mockedApiRequest.mockReset();
});

describe("LeaderboardPage", () => {
  test("gates the leaderboard behind sign-in for guest players", () => {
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
        <LeaderboardPage />
      </Provider>
    );

    expect(screen.getByText(/verified daily rankings/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /sign in to view leaderboard/i })).toHaveAttribute(
      "href",
      expect.stringContaining("/api/v1/auth/signin/google")
    );
  });

  test("loads and renders verified leaderboard rows for signed-in users", async () => {
    mockedApiRequest
      .mockResolvedValueOnce({
        entries: [
          {
            rank: 1,
            userId: "user-1",
            name: "Ada",
            score: 140,
            timeTaken: 36,
            difficulty: 3,
            isCurrentUser: true
          }
        ]
      })
      .mockResolvedValueOnce({
        entries: []
      });

    render(
      <Provider
        store={createStore({
          status: "ready",
          mergeStatus: "idle",
          authAvailable: true,
          authenticated: true,
          mode: "user",
          user: {
            id: "user-1",
            name: "Ada",
            email: "ada@example.com",
            image: null
          }
        })}
      >
        <LeaderboardPage />
      </Provider>
    );

    const table = await screen.findByRole("table");
    const mobileLeaderboard = screen.getByRole("region", { name: /mobile leaderboard/i });
    expect(within(table).getByText("Ada")).toBeInTheDocument();
    expect(within(table).getByText("140")).toBeInTheDocument();
    expect(mobileLeaderboard).toBeInTheDocument();
    expect(within(mobileLeaderboard).getByText("#1")).toBeInTheDocument();
    expect(within(mobileLeaderboard).getByText("140 pts")).toBeInTheDocument();
    expect(within(mobileLeaderboard).getByText("36s")).toBeInTheDocument();
    expect(mockedApiRequest).toHaveBeenCalledWith(
      `/api/v1/leaderboard/daily?date=${encodeURIComponent(getTodayDateKey())}&limit=100`
    );

    fireEvent.change(screen.getByLabelText(/date/i), {
      target: { value: "2026-03-07" }
    });

    expect(await within(screen.getByRole("table")).findByText(/no verified scores yet for this day/i)).toBeInTheDocument();
    expect(screen.getByRole("region", { name: /mobile leaderboard/i })).toHaveTextContent(/no verified scores yet for this day/i);
  });

  test("shows leaderboard errors from the API", async () => {
    mockedApiRequest.mockRejectedValueOnce(new Error("Leaderboard offline"));

    render(
      <Provider
        store={createStore({
          status: "ready",
          mergeStatus: "idle",
          authAvailable: true,
          authenticated: true,
          mode: "user",
          user: {
            id: "user-1",
            name: "Ada",
            email: "ada@example.com",
            image: null
          }
        })}
      >
        <LeaderboardPage />
      </Provider>
    );

    expect(await screen.findByText("Leaderboard offline")).toBeInTheDocument();
  });

  test("shows a backend configuration message when auth is unavailable", () => {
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
        <LeaderboardPage />
      </Provider>
    );

    expect(screen.getByText(/google auth is not configured on the backend yet/i)).toBeInTheDocument();
  });
});
