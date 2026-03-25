import { addDays, buildDailySeed, isValidDateKey, signDailySeed } from "./backend/src/lib/verification";

export const DEV_API_PROXY_TARGET = "http://localhost:8787";
const DEV_SEED_SECRET = process.env.PUZZLE_HMAC_SECRET ?? process.env.AUTH_SECRET ?? "dev-seed-secret-change-me";

export type DevGuestSessionPayload = {
  authAvailable: false;
  authenticated: false;
  mode: "guest";
};

export type DevSeedEnvelope = {
  date: string;
  seed: string;
  signature: string;
  expiresAt: string;
};

export const buildDevGuestSessionPayload = (): DevGuestSessionPayload => ({
  authAvailable: false,
  authenticated: false,
  mode: "guest"
});

export const parseDevSeedWindowQuery = (
  searchParams: URLSearchParams
): { start: string; days: number } | null => {
  const start = searchParams.get("start");
  const rawDays = searchParams.get("days");
  const days = Number(rawDays);

  if (!start || !isValidDateKey(start) || !Number.isInteger(days) || days < 1 || days > 8) {
    return null;
  }

  return { start, days };
};

export const buildDevSeedEnvelopeEntries = (start: string, days: number): DevSeedEnvelope[] => {
  return Array.from({ length: days }, (_, index) => {
    const date = addDays(start, index);
    return {
      date,
      seed: buildDailySeed(date),
      signature: signDailySeed(date, DEV_SEED_SECRET),
      expiresAt: `${addDays(date, 2)}T00:00:00.000Z`
    };
  });
};
