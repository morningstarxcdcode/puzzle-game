import { addDays, generateYearHeatmapDates, getWeekEndDateKey, getWeekStartDateKey, toDateKey } from "../src/lib/date";

describe("date utils", () => {
  test("builds week boundaries from any date key", () => {
    expect(getWeekStartDateKey("2026-01-01")).toBe("2025-12-28");
    expect(getWeekEndDateKey("2026-01-01")).toBe("2026-01-03");
  });

  test("builds full heatmap range in whole weeks", () => {
    const dates = generateYearHeatmapDates(2024);
    expect(dates.length % 7).toBe(0);
    expect(dates[0]).toBe("2023-12-31");
    expect(dates[dates.length - 1]).toBe("2025-01-04");
  });

  test("preserves local date at midnight boundaries", () => {
    const base = "2026-03-07";
    const next = addDays(base, 1);
    expect(toDateKey(new Date(next))).toBe("2026-03-08");
  });
});
