import { puzzleApi } from "../src/features/puzzle/puzzleGateway";

describe("puzzle gateway prefetch", () => {
  test("prefetches daily puzzle window for today plus next 7 days", async () => {
    const prefetched = await puzzleApi.prefetchDailyWindow("2026-03-07");
    const first = await puzzleApi.generatePuzzle({ dateKey: "2026-03-07", mode: "daily" });
    const last = await puzzleApi.generatePuzzle({ dateKey: "2026-03-14", mode: "daily" });

    expect(prefetched).toHaveLength(8);
    expect(prefetched.every((puzzle) => puzzle.mode === "daily")).toBe(true);
    expect(prefetched[0]).toBe(first);
    expect(prefetched[7]).toBe(last);
  });

  test("normalizes invalid day counts and serves deterministic cached puzzles", async () => {
    const oneDay = await puzzleApi.prefetchDailyWindow("2026-01-01", 0);
    const first = await puzzleApi.generatePuzzle({ dateKey: "2026-01-01", mode: "daily" });
    const second = await puzzleApi.generatePuzzle({ dateKey: "2026-01-01", mode: "daily" });

    expect(oneDay).toHaveLength(1);
    expect(first).toBe(second);
  });
});
