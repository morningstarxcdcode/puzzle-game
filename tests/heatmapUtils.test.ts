import { generateYearDates, generateYearHeatmapDates, isLeapYear } from "../src/lib/date";
import { buildHeatmapCells, getHeatmapTooltip, groupHeatmapByWeek } from "../src/features/heatmap/heatmapUtils";
import type { ActivityRecord } from "../src/features/sync/types";

describe("heatmap utils", () => {
  test("builds 366 dates for leap year", () => {
    const dates = generateYearDates(2024);
    expect(dates).toHaveLength(366);
    expect(dates[0]).toBe("2024-01-01");
    expect(dates[dates.length - 1]).toBe("2024-12-31");
    expect(isLeapYear(2024)).toBe(true);
  });

  test("builds weekday-aligned heatmap range", () => {
    const dates = generateYearHeatmapDates(2026);
    expect(dates[0]).toBe("2025-12-28");
    expect(dates[dates.length - 1]).toBe("2027-01-02");
    expect(dates.length % 7).toBe(0);
  });

  test("maps activity to expected intensity levels", () => {
    const activities: ActivityRecord[] = [
      {
        id: "daily:2026-01-01",
        date: "2026-01-01",
        mode: "daily",
        puzzleId: "p1",
        solved: true,
        score: 80,
        timeTaken: 30,
        attempts: 1,
        hintUsed: false,
        difficulty: 1,
        synced: false,
        completedAt: "2026-01-01T10:00:00.000Z",
        isPerfect: false,
        achievementEvents: []
      },
      {
        id: "daily:2026-01-02",
        date: "2026-01-02",
        mode: "daily",
        puzzleId: "p2",
        solved: true,
        score: 140,
        timeTaken: 20,
        attempts: 1,
        hintUsed: false,
        difficulty: 3,
        synced: false,
        completedAt: "2026-01-02T10:00:00.000Z",
        isPerfect: true,
        achievementEvents: []
      }
    ];

    const cells = buildHeatmapCells(2026, activities);
    const first = cells.find((cell) => cell.date === "2026-01-01");
    const second = cells.find((cell) => cell.date === "2026-01-02");
    const outside = cells.find((cell) => cell.date === "2025-12-31");

    expect(first?.level).toBe(1);
    expect(second?.level).toBe(4);
    expect(outside?.isInYear).toBe(false);
    expect(outside?.level).toBe(0);
  });

  test("groups cells into weekly columns", () => {
    const cells = buildHeatmapCells(2026, []);
    const columns = groupHeatmapByWeek(cells);

    expect(columns.length).toBeGreaterThan(50);
    expect(columns.every((column) => column.length <= 7)).toBe(true);
    expect(columns[0]?.length).toBe(7);
  });

  test("returns correct tooltip variants", () => {
    const outside = {
      date: "2025-12-31",
      level: 0 as const,
      solved: false,
      score: 0,
      difficulty: 0,
      timeTaken: 0,
      mode: "daily" as const,
      isInYear: false,
      isToday: false
    };
    const unsolved = {
      ...outside,
      date: "2026-01-03",
      isInYear: true
    };
    const solved = {
      ...outside,
      date: "2026-01-04",
      isInYear: true,
      solved: true,
      score: 140,
      timeTaken: 21,
      difficulty: 3,
      level: 4 as const
    };

    expect(getHeatmapTooltip(outside)).toContain("Outside selected year");
    expect(getHeatmapTooltip(unsolved)).toContain("Not solved");
    expect(getHeatmapTooltip(solved)).toContain("score 140, 21s, difficulty 3");
  });
});
