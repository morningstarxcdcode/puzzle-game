import {
  addDays,
  buildDailySeed,
  canonicalizeVerifiedEntry,
  calculateExpectedDailyScore,
  computeStreaks,
  isValidDateKey,
  isSyncDateReasonable,
  signDailySeed,
  verifyEntry
} from "../backend/src/lib/verification";

describe("backend verification helpers", () => {
  const secret = "test-secret";
  const now = new Date(Date.UTC(2026, 2, 8, 12, 0, 0));

  test("signs deterministic daily seeds and verifies matching entries", () => {
    const date = "2026-03-08";
    const signature = signDailySeed(date, secret);
    const score = calculateExpectedDailyScore(3, 40, 1, false);

    expect(buildDailySeed(date)).toBe("2026-03-08:daily:0");
    expect(signature).toHaveLength(64);
    expect(
      verifyEntry(
        {
          date,
          score,
          timeTaken: 40,
          difficulty: 3,
          attempts: 1,
          hintUsed: false,
          seedSignature: signature
        },
        secret,
        now
      )
    ).toBe(true);
  });

  test("rejects invalid, impossible, or future dates and mismatched signatures", () => {
    const validDate = "2026-03-08";
    const score = calculateExpectedDailyScore(2, 60, 1, true);

    expect(isValidDateKey(validDate)).toBe(true);
    expect(isSyncDateReasonable("not-a-date", now)).toBe(false);
    expect(isValidDateKey("2026-02-30")).toBe(false);
    expect(isSyncDateReasonable("2019-12-31", now)).toBe(false);
    expect(isSyncDateReasonable(addDays(validDate, 1), now)).toBe(false);
    expect(
      verifyEntry(
        {
          date: "not-a-date",
          score,
          timeTaken: 60,
          difficulty: 2,
          attempts: 1,
          hintUsed: true,
          seedSignature: signDailySeed(validDate, secret)
        },
        secret,
        now
      )
    ).toBe(false);
    expect(
      verifyEntry(
        {
          date: validDate,
          score,
          timeTaken: 60,
          difficulty: 2,
          attempts: 1,
          hintUsed: true,
          seedSignature: "wrong-signature"
        },
        secret,
        now
      )
    ).toBe(false);
  });

  test("canonicalizes verified entries to the approved server-side score", () => {
    const date = "2026-03-08";
    const signature = signDailySeed(date, secret);
    const mismatchedEntry = {
      date,
      score: 10,
      timeTaken: 20,
      difficulty: 2,
      attempts: 3,
      hintUsed: true,
      seedSignature: signature
    };

    expect(verifyEntry(mismatchedEntry, secret, now)).toBe(false);
    expect(canonicalizeVerifiedEntry(mismatchedEntry, secret, now)).toEqual({
      ...mismatchedEntry,
      score: 123
    });
  });

  test("applies the approved multipliers, penalties, bonuses, and clamp", () => {
    expect(calculateExpectedDailyScore(1, 20, 1, false)).toBe(175);
    expect(calculateExpectedDailyScore(2, 20, 3, true)).toBe(123);
    expect(calculateExpectedDailyScore(3, 180, 1, false)).toBe(201);
    expect(calculateExpectedDailyScore(1, 600, 10, true)).toBe(10);
  });

  test("computes current and best streak lengths", () => {
    expect(computeStreaks([], now)).toEqual({ current: 0, best: 0 });
    expect(computeStreaks(["2026-03-05", "2026-03-06", "2026-03-08"], now)).toEqual({
      current: 1,
      best: 2
    });
    expect(computeStreaks(["2026-03-06", "2026-03-07", "2026-03-08"], now)).toEqual({
      current: 3,
      best: 3
    });
  });
});
