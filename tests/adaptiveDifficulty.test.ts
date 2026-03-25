import { calculateAdaptiveDifficulty } from "../src/features/puzzle/adaptiveDifficulty";
import type { ActivityRecord } from "../src/features/sync/types";

const makeActivity = (
  overrides: Partial<ActivityRecord> & Pick<ActivityRecord, "id" | "completedAt">
): ActivityRecord => {
  const { id, completedAt, ...rest } = overrides;

  return {
    id,
  date: "2026-03-08",
  mode: "practice",
  puzzleId: "puzzle",
  solved: true,
  score: 120,
  timeTaken: 32,
  attempts: 1,
  hintUsed: false,
  difficulty: 2,
  synced: false,
    completedAt,
  isPerfect: false,
  achievementEvents: [],
    ...rest
  };
};

describe("adaptive difficulty", () => {
  test("defaults to medium when there is no recent non-daily activity", () => {
    expect(calculateAdaptiveDifficulty([])).toBe(2);
  });

  test("raises difficulty for consistently strong recent play", () => {
    const activities = Array.from({ length: 6 }, (_, index) =>
      makeActivity({
        id: `high-${index}`,
        completedAt: `2026-03-0${index + 1}T10:00:00.000Z`,
        timeTaken: 28,
        attempts: 1,
        hintUsed: false,
        solved: true,
        mode: "sprint"
      })
    );

    expect(calculateAdaptiveDifficulty(activities)).toBe(3);
  });

  test("lowers difficulty for recent struggles", () => {
    const activities = Array.from({ length: 6 }, (_, index) =>
      makeActivity({
        id: `low-${index}`,
        completedAt: `2026-03-0${index + 1}T10:00:00.000Z`,
        timeTaken: 110,
        attempts: 3,
        hintUsed: true,
        solved: index % 2 === 0 ? false : true
      })
    );

    expect(calculateAdaptiveDifficulty(activities)).toBe(1);
  });
});
