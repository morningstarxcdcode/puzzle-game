import type { ActivityRecord } from "../sync/types";
import type { PuzzleDifficulty } from "./types";

const RECENT_SAMPLE_SIZE = 6;

export const calculateAdaptiveDifficulty = (activities: ActivityRecord[]): PuzzleDifficulty => {
  const recent = [...activities]
    .filter((activity) => activity.mode !== "daily")
    .sort((left, right) => Date.parse(right.completedAt) - Date.parse(left.completedAt))
    .slice(0, RECENT_SAMPLE_SIZE);

  if (recent.length === 0) {
    return 2;
  }

  const solved = recent.filter((activity) => activity.solved);
  const solveRate = solved.length / recent.length;
  const averageTime = solved.length ? solved.reduce((total, activity) => total + activity.timeTaken, 0) / solved.length : 120;
  const averageAttempts = recent.reduce((total, activity) => total + activity.attempts, 0) / recent.length;
  const hintRate = recent.filter((activity) => activity.hintUsed).length / recent.length;

  if (solveRate >= 0.75 && averageTime <= 45 && averageAttempts <= 1.5 && hintRate <= 0.2) {
    return 3;
  }

  if (solveRate <= 0.45 || averageTime >= 90 || averageAttempts >= 2.5 || hintRate >= 0.5) {
    return 1;
  }

  return 2;
};
