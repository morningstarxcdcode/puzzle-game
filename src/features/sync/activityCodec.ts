import type { ActivityRecord } from "./types";

type PackedActivityRecordV1 = {
  id: string;
  date: string;
  synced: boolean;
  _v: 1;
  m: ActivityRecord["mode"];
  p: string;
  sv: 0 | 1;
  sc: number;
  tt: number;
  at: number;
  hu: 0 | 1;
  df: number;
  ca: string;
  ip: 0 | 1;
  ae: string;
  ss?: string;
  vs?: "server" | "local";
  vf?: 0 | 1;
};

const asBinary = (value: boolean): 0 | 1 => (value ? 1 : 0);
const fromBinary = (value: unknown): boolean => value === 1;

const parseAchievements = (value: unknown): ActivityRecord["achievementEvents"] => {
  if (typeof value !== "string" || !value.trim()) {
    return [];
  }
  return value.split("|").filter((item) => item.length > 0) as ActivityRecord["achievementEvents"];
};

export const encodeActivityRecord = (activity: ActivityRecord): PackedActivityRecordV1 => {
  return {
    id: activity.id,
    date: activity.date,
    synced: activity.synced,
    _v: 1,
    m: activity.mode,
    p: activity.puzzleId,
    sv: asBinary(activity.solved),
    sc: activity.score,
    tt: activity.timeTaken,
    at: activity.attempts,
    hu: asBinary(activity.hintUsed),
    df: activity.difficulty,
    ca: activity.completedAt,
    ip: asBinary(activity.isPerfect),
    ae: activity.achievementEvents.join("|"),
    ss: activity.seedSignature,
    vs: activity.verificationSource,
    vf: activity.verified === undefined ? undefined : asBinary(activity.verified)
  };
};

const isLegacyRecord = (value: unknown): value is ActivityRecord => {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  return "puzzleId" in value && "date" in value && "mode" in value;
};

const isPackedRecordV1 = (value: unknown): value is PackedActivityRecordV1 => {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  return "_v" in value && (value as PackedActivityRecordV1)._v === 1;
};

export const decodeActivityRecord = (value: unknown): ActivityRecord | null => {
  if (isLegacyRecord(value)) {
    return value;
  }

  if (!isPackedRecordV1(value)) {
    return null;
  }

  const mode = value.m === "practice" || value.m === "sprint" ? value.m : "daily";
  return {
    id: value.id,
    date: value.date,
    mode,
    puzzleId: value.p,
    solved: fromBinary(value.sv),
    score: value.sc,
    timeTaken: value.tt,
    attempts: value.at,
    hintUsed: fromBinary(value.hu),
    difficulty: value.df,
    synced: value.synced,
    completedAt: value.ca,
    isPerfect: fromBinary(value.ip),
    achievementEvents: parseAchievements(value.ae),
    seedSignature: value.ss,
    verificationSource: value.vs,
    verified: value.vf === undefined ? undefined : fromBinary(value.vf)
  };
};

export const decodeActivityRecords = (values: unknown[]): ActivityRecord[] => {
  return values
    .map((value) => decodeActivityRecord(value))
    .filter((item): item is ActivityRecord => item !== null);
};
