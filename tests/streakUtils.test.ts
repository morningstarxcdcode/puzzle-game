import {
  calculateBestStreak,
  calculateCurrentStreak,
  getAchievementCandidates,
  getDailySolvedActivities,
  listUnlockedMilestones
} from "../src/features/streak/streakUtils";
import type { ActivityRecord } from "../src/features/sync/types";

const activity = (date: string, solved = true): ActivityRecord => ({
  id: `daily:${date}`,
  date,
  mode: "daily",
  puzzleId: `daily-${date}`,
  solved,
  score: solved ? 90 : 0,
  timeTaken: 40,
  attempts: 1,
  hintUsed: false,
  difficulty: 2,
  synced: false,
  completedAt: `${date}T10:00:00.000Z`,
  isPerfect: false,
  achievementEvents: []
});

describe("streak utils", () => {
  test("calculates current streak from today backwards", () => {
    const data = [activity("2026-03-05"), activity("2026-03-06"), activity("2026-03-07")];
    expect(calculateCurrentStreak(data, "2026-03-07")).toBe(3);
  });

  test("breaks streak when a day is missing", () => {
    const data = [activity("2026-03-05"), activity("2026-03-07")];
    expect(calculateCurrentStreak(data, "2026-03-07")).toBe(1);
  });

  test("returns best streak across historical data", () => {
    const data = [
      activity("2026-02-01"),
      activity("2026-02-02"),
      activity("2026-02-03"),
      activity("2026-02-07"),
      activity("2026-02-08")
    ];
    expect(calculateBestStreak(data)).toBe(3);
  });

  test("returns zero best streak when no solved daily entries", () => {
    expect(calculateBestStreak([])).toBe(0);
    expect(calculateBestStreak([activity("2026-03-07", false)])).toBe(0);
  });

  test("filters solved daily activities and sorts by date", () => {
    const mixed: ActivityRecord[] = [
      { ...activity("2026-03-03"), mode: "practice" },
      activity("2026-03-05"),
      activity("2026-03-04"),
      activity("2026-03-02", false)
    ];

    const solved = getDailySolvedActivities(mixed);
    expect(solved.map((item) => item.date)).toEqual(["2026-03-04", "2026-03-05"]);
  });

  test("computes milestone list and achievement candidates", () => {
    expect(listUnlockedMilestones(6)).toEqual([]);
    expect(listUnlockedMilestones(30)).toEqual([7, 30]);
    expect(listUnlockedMilestones(120)).toEqual([7, 30, 100]);

    expect(getAchievementCandidates(1, false, 0)).toEqual([]);
    expect(getAchievementCandidates(8, true, 2)).toEqual(["streak_7", "perfect_day", "consistency_master"]);
    expect(getAchievementCandidates(120, true, 5)).toEqual([
      "streak_7",
      "streak_30",
      "streak_100",
      "perfect_day",
      "consistency_master"
    ]);
  });
});
