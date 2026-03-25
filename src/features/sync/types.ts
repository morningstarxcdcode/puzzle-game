import type { PuzzleDifficulty, PuzzleMode } from "../puzzle/types";

export type AchievementType =
  | "streak_7"
  | "streak_30"
  | "streak_100"
  | "perfect_day"
  | "consistency_master";

export type AchievementEvent = {
  type: AchievementType;
  unlockedAt: string;
  sourceDate: string;
};

export type ActivityRecord = {
  id: string;
  date: string;
  mode: PuzzleMode;
  puzzleId: string;
  solved: boolean;
  score: number;
  timeTaken: number;
  attempts: number;
  hintUsed: boolean;
  difficulty: number;
  synced: boolean;
  completedAt: string;
  isPerfect: boolean;
  achievementEvents: AchievementType[];
  seedSignature?: string;
  verificationSource?: "server" | "local";
  verified?: boolean;
};

export type AchievementState = {
  type: AchievementType;
  unlockedAt: string;
  count: number;
};

export type PuzzleProgressValue =
  | string
  | number
  | boolean
  | null
  | PuzzleProgressValue[]
  | { [key: string]: PuzzleProgressValue };

export type PuzzleProgressState = {
  [key: string]: PuzzleProgressValue;
};

export type PuzzleProgressTimer = {
  elapsedMs?: number;
  remainingMs?: number;
};

export type PuzzleProgressSnapshot = {
  id: string;
  mode: PuzzleMode;
  puzzleId: string;
  date: string;
  state: PuzzleProgressState;
  timer: PuzzleProgressTimer;
  attempts: number;
  hintUsed: boolean;
  updatedAt: string;
  difficulty?: PuzzleDifficulty;
  seed?: string;
  seedSignature?: string;
};

export type PuzzleProgressSnapshotInput = Omit<PuzzleProgressSnapshot, "updatedAt"> & {
  updatedAt?: string;
};

export type SyncEntryV2 = {
  id: string;
  date: string;
  score: number;
  timeTaken: number;
  difficulty: number;
  attempts: number;
  hintUsed: boolean;
  seedSignature?: string;
};

export type SyncRequestMeta = {
  timezone: string;
  deviceDate: string;
  appVersion: string;
};

export type SyncResponseV2 = {
  successIds: string[];
  rejectedIds: string[];
};

export type SyncAdapterV2 = {
  pushDailyScores: (entries: SyncEntryV2[], meta: SyncRequestMeta) => Promise<SyncResponseV2>;
};

export type ServerDailySeedEnvelope = {
  date: string;
  seed: string;
  signature: string;
  expiresAt: string;
};

export type ServerSummary = {
  totalSolved: number;
  averageScore: number;
  averageTimeTaken: number;
  bestSprintScore: number;
  currentStreak: number;
  bestStreak: number;
};

export type ServerSession = {
  authAvailable: boolean;
  authenticated: boolean;
  mode: "guest" | "user";
  user?: {
    id: string;
    name: string | null;
    email: string | null;
    image: string | null;
  };
  stats?: ServerSummary;
};

export type LeaderboardEntry = {
  rank: number;
  userId: string;
  name: string;
  image?: string | null;
  score: number;
  timeTaken: number;
  difficulty: number;
  isCurrentUser: boolean;
};

export type ChallengeRecord = {
  code: string;
  date: string;
  challenger: string;
  targetScore: number;
  targetTimeTaken: number;
  difficulty: number;
  expiresAt: string;
  isExpired?: boolean;
};
