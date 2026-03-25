jest.mock("../src/lib/api", () => ({
  apiRequest: jest.fn(),
  buildApiUrl: (path: string) => path
}));

import leaderboardReducer, { fetchLeaderboard, setSelectedDate } from "../src/store/leaderboardSlice";

describe("leaderboard slice", () => {
  test("updates the selected date", () => {
    const state = leaderboardReducer(undefined, setSelectedDate("2026-03-07"));
    expect(state.selectedDate).toBe("2026-03-07");
  });

  test("falls back to generic error copy for rejected loads", () => {
    const state = leaderboardReducer(undefined, {
      type: fetchLeaderboard.rejected.type,
      error: {}
    } as never);

    expect(state).toMatchObject({
      status: "error",
      error: "Unable to load leaderboard"
    });
  });
});
