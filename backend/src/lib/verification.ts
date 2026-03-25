import crypto from "node:crypto";

export type VerifiableSyncEntry = {
  date: string;
  score: number;
  timeTaken: number;
  difficulty: number;
  attempts: number;
  hintUsed: boolean;
  seedSignature?: string;
};

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export const isValidDateKey = (dateKey: string): boolean => {
  if (!DATE_KEY_PATTERN.test(dateKey)) {
    return false;
  }

  const [year, month, day] = dateKey.split("-").map(Number);
  if (![year, month, day].every(Number.isInteger)) {
    return false;
  }

  const candidate = new Date(Date.UTC(year, month - 1, day));
  return (
    candidate.getUTCFullYear() === year &&
    candidate.getUTCMonth() === month - 1 &&
    candidate.getUTCDate() === day
  );
};

export const normalizeDate = (dateKey: string): Date => {
  if (!isValidDateKey(dateKey)) {
    return new Date(Number.NaN);
  }

  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
};

export const toDateKey = (date: Date): string => {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

export const addDays = (dateKey: string, days: number): string => {
  const next = normalizeDate(dateKey);
  next.setUTCDate(next.getUTCDate() + days);
  return toDateKey(next);
};

export const buildDailySeed = (dateKey: string): string => `${dateKey}:daily:0`;

export const signDailySeed = (dateKey: string, secret: string): string => {
  return crypto.createHmac("sha256", secret).update(buildDailySeed(dateKey)).digest("hex");
};

export const isSyncDateReasonable = (dateKey: string, now = new Date()): boolean => {
  const date = normalizeDate(dateKey);
  if (Number.isNaN(date.getTime())) {
    return false;
  }

  const nowUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const minDate = new Date(Date.UTC(nowUtc.getUTCFullYear() - 5, 0, 1));
  return date >= minDate && date <= nowUtc;
};

export const calculateExpectedDailyScore = (
  difficulty: number,
  timeTakenSeconds: number,
  attempts: number,
  hintUsed: boolean
): number => {
  const baseScore = 120;
  const difficultyBonus = { 1: 0, 2: 20, 3: 40 }[difficulty] ?? 0;
  const timeMultiplier =
    timeTakenSeconds <= 90 ? 1.25 : timeTakenSeconds <= 180 ? 1.1 : timeTakenSeconds <= 300 ? 1 : 0.9;
  const attemptPenalty = Math.max(0, attempts - 1) * 12;
  const hintPenalty = hintUsed ? 18 : 0;
  const perfectBonus = attempts === 1 && !hintUsed ? 25 : 0;
  const rawScore = (baseScore + difficultyBonus - attemptPenalty - hintPenalty) * timeMultiplier + perfectBonus;
  return Math.min(300, Math.max(10, Math.round(rawScore)));
};

export const verifyEntry = (entry: VerifiableSyncEntry, secret: string, now = new Date()): boolean => {
  if (!isSyncDateReasonable(entry.date, now)) {
    return false;
  }

  const hasValidSignature = entry.seedSignature === signDailySeed(entry.date, secret);
  const expectedScore = calculateExpectedDailyScore(entry.difficulty, entry.timeTaken, entry.attempts, entry.hintUsed);
  return hasValidSignature && expectedScore === entry.score;
};

export const canonicalizeVerifiedEntry = (
  entry: VerifiableSyncEntry,
  secret: string,
  now = new Date()
): VerifiableSyncEntry | null => {
  const canonicalEntry = {
    ...entry,
    score: calculateExpectedDailyScore(entry.difficulty, entry.timeTaken, entry.attempts, entry.hintUsed)
  };

  return verifyEntry(canonicalEntry, secret, now) ? canonicalEntry : null;
};

export const computeStreaks = (dates: string[], now = new Date()): { current: number; best: number } => {
  if (dates.length === 0) {
    return { current: 0, best: 0 };
  }

  const sorted = Array.from(new Set(dates)).sort((a, b) => a.localeCompare(b));
  const dateSet = new Set(sorted);
  let current = 0;
  let best = 0;
  let run = 0;
  let previousDate: string | null = null;

  for (const date of sorted) {
    if (!previousDate) {
      run = 1;
      best = 1;
      previousDate = date;
      continue;
    }

    if (date === addDays(previousDate, 1)) {
      run += 1;
    } else {
      run = 1;
    }

    best = Math.max(best, run);
    previousDate = date;
  }

  let cursor = toDateKey(now);
  while (dateSet.has(cursor)) {
    current += 1;
    cursor = addDays(cursor, -1);
  }

  return { current, best };
};
