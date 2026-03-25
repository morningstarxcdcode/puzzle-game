import { buildDailySeed, signDailySeed } from "../backend/src/lib/verification";
import {
  buildDevGuestSessionPayload,
  buildDevSeedEnvelopeEntries,
  parseDevSeedWindowQuery
} from "../devApiFallback";

describe("dev API fallback helpers", () => {
  test("builds a guest session payload when the backend is unavailable", () => {
    expect(buildDevGuestSessionPayload()).toEqual({
      authAvailable: false,
      authenticated: false,
      mode: "guest"
    });
  });

  test("validates the local seed-window query", () => {
    expect(parseDevSeedWindowQuery(new URLSearchParams("start=2026-03-25&days=8"))).toEqual({
      start: "2026-03-25",
      days: 8
    });

    expect(parseDevSeedWindowQuery(new URLSearchParams("start=2026-03-25&days=9"))).toBeNull();
    expect(parseDevSeedWindowQuery(new URLSearchParams("start=bad-date&days=4"))).toBeNull();
  });

  test("builds daily seed envelopes using the same seed format as the backend", () => {
    const entries = buildDevSeedEnvelopeEntries("2026-03-25", 2);

    expect(entries).toHaveLength(2);
    expect(entries[0]).toMatchObject({
      date: "2026-03-25",
      seed: buildDailySeed("2026-03-25"),
      signature: signDailySeed("2026-03-25", "dev-seed-secret-change-me"),
      expiresAt: "2026-03-27T00:00:00.000Z"
    });
    expect(entries[1]).toMatchObject({
      date: "2026-03-26",
      seed: buildDailySeed("2026-03-26"),
      signature: signDailySeed("2026-03-26", "dev-seed-secret-change-me"),
      expiresAt: "2026-03-28T00:00:00.000Z"
    });
  });
});
