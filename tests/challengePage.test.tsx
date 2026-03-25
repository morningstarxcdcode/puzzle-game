import { configureStore } from "@reduxjs/toolkit";
import { render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import challengeReducer from "../src/store/challengeSlice";
import leaderboardReducer from "../src/store/leaderboardSlice";
import sessionReducer from "../src/store/sessionSlice";
import { ChallengePage } from "../src/pages/ChallengePage";
import { apiRequest } from "../src/lib/api";
import { dbApi } from "../src/features/sync/clientGateway";
import { getTodayDateKey } from "../src/lib/date";

jest.mock("../src/lib/api", () => ({
  apiRequest: jest.fn(),
  buildApiUrl: (path: string) => path
}));

jest.mock("../src/features/sync/clientGateway", () => ({
  dbApi: {
    getDailyActivityByDate: jest.fn()
  }
}));

const mockedApiRequest = apiRequest as jest.MockedFunction<typeof apiRequest>;
const mockedDbApi = dbApi as jest.Mocked<typeof dbApi>;

const createStore = () =>
  configureStore({
    reducer: {
      session: sessionReducer,
      leaderboard: leaderboardReducer,
      challenge: challengeReducer
    }
  });

const renderChallengeRoute = (initialEntry: string, path = "/challenge/:code") => {
  return render(
    <Provider store={createStore()}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path={path} element={<ChallengePage />} />
        </Routes>
      </MemoryRouter>
    </Provider>
  );
};

beforeEach(() => {
  mockedApiRequest.mockReset();
  mockedDbApi.getDailyActivityByDate.mockReset();
});

describe("ChallengePage", () => {
  test("renders a placeholder view when no challenge code is present", () => {
    renderChallengeRoute("/challenge", "/challenge");

    expect(screen.getByText(/friend showdown/i)).toBeInTheDocument();
    expect(mockedApiRequest).not.toHaveBeenCalled();
  });

  test("shows archived challenge messaging when the challenge date is not today", async () => {
    mockedApiRequest.mockResolvedValueOnce({
      code: "retro-1",
      date: "2026-03-01",
      challenger: "Grace",
      targetScore: 130,
      targetTimeTaken: 42,
      difficulty: 3,
      expiresAt: "2026-03-03T00:00:00.000Z"
    });

    renderChallengeRoute("/challenge/retro-1");

    expect(await screen.findByText("Grace")).toBeInTheDocument();
    expect(screen.getByText(/this challenge is archived/i)).toBeInTheDocument();
  });

  test("shows a winning verdict when today’s activity beats the challenge", async () => {
    const today = getTodayDateKey();
    mockedApiRequest.mockResolvedValueOnce({
      code: "today-1",
      date: today,
      challenger: "Ada",
      targetScore: 120,
      targetTimeTaken: 50,
      difficulty: 2,
      expiresAt: `${today}T23:59:59.000Z`
    });
    mockedDbApi.getDailyActivityByDate.mockResolvedValueOnce({
      id: "daily-1",
      date: today,
      mode: "daily",
      puzzleId: "puzzle-1",
      solved: true,
      score: 140,
      timeTaken: 32,
      attempts: 1,
      hintUsed: false,
      difficulty: 2,
      synced: true,
      completedAt: `${today}T12:00:00.000Z`,
      isPerfect: true,
      achievementEvents: []
    });

    renderChallengeRoute("/challenge/today-1");

    expect(await screen.findByText("Ada")).toBeInTheDocument();
    expect(await screen.findByText(/challenge beaten/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /play today’s puzzle/i })).toHaveAttribute("href", "/");
  });

  test("asks the player to improve when today’s result does not beat the challenge", async () => {
    const today = getTodayDateKey();
    mockedApiRequest.mockResolvedValueOnce({
      code: "today-2",
      date: today,
      challenger: "Lin",
      targetScore: 150,
      targetTimeTaken: 30,
      difficulty: 3,
      expiresAt: `${today}T23:59:59.000Z`
    });
    mockedDbApi.getDailyActivityByDate.mockResolvedValueOnce({
      id: "daily-2",
      date: today,
      mode: "daily",
      puzzleId: "puzzle-2",
      solved: true,
      score: 120,
      timeTaken: 45,
      attempts: 1,
      hintUsed: false,
      difficulty: 3,
      synced: true,
      completedAt: `${today}T12:30:00.000Z`,
      isPerfect: false,
      achievementEvents: []
    });

    renderChallengeRoute("/challenge/today-2");

    expect(await screen.findByText("Lin")).toBeInTheDocument();
    expect(await screen.findByText(/score higher or solve faster to beat this challenge/i)).toBeInTheDocument();
  });

  test("shows API errors when the challenge cannot be loaded", async () => {
    mockedApiRequest.mockRejectedValueOnce(new Error("Challenge missing"));

    renderChallengeRoute("/challenge/missing");

    expect(await screen.findByText("Challenge missing")).toBeInTheDocument();
  });
});
