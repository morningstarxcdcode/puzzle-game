import { buildDailyChallengeLink, parseDailyChallengeLink } from "../src/features/puzzle/challengeLinks";

describe("challenge links", () => {
  test("builds and parses a signed same-origin challenge link", async () => {
    const link = await buildDailyChallengeLink({
      version: 1,
      date: "2026-03-08",
      challenger: "Player-ABCD",
      targetScore: 180,
      targetTimeTaken: 31,
      difficulty: 3
    });

    const parsed = await parseDailyChallengeLink(new URL(link).search);

    expect(parsed).toEqual({
      version: 1,
      date: "2026-03-08",
      challenger: "Player-ABCD",
      targetScore: 180,
      targetTimeTaken: 31,
      difficulty: 3
    });
  });
});
