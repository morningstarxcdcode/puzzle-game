import { decodeActivityRecord, decodeActivityRecords, encodeActivityRecord } from "../src/features/sync/activityCodec";
import type { ActivityRecord } from "../src/features/sync/types";

const sample: ActivityRecord = {
  id: "daily:2026-03-07",
  date: "2026-03-07",
  mode: "daily",
  puzzleId: "puzzle-1",
  solved: true,
  score: 140,
  timeTaken: 24,
  attempts: 1,
  hintUsed: false,
  difficulty: 3,
  synced: false,
  completedAt: "2026-03-07T10:00:00.000Z",
  isPerfect: true,
  achievementEvents: ["streak_7", "perfect_day"]
};

describe("activity codec", () => {
  test("round-trips packed activity payload", () => {
    const packed = encodeActivityRecord(sample);
    const decoded = decodeActivityRecord(packed);

    expect(decoded).toEqual(sample);
  });

  test("supports legacy uncompressed records", () => {
    const decoded = decodeActivityRecord(sample);
    expect(decoded).toEqual(sample);
  });

  test("returns null for invalid payload", () => {
    expect(decodeActivityRecord({})).toBeNull();
    expect(decodeActivityRecord(null)).toBeNull();
  });

  test("decodes array and filters invalid entries", () => {
    const packed = encodeActivityRecord(sample);
    const decoded = decodeActivityRecords([packed, {}, sample]);

    expect(decoded).toHaveLength(2);
    expect(decoded[0]?.id).toBe(sample.id);
    expect(decoded[1]?.id).toBe(sample.id);
  });
});
