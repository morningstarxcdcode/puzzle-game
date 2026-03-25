import { addDays, diffDays, getTodayDateKey } from "../../lib/date";
import type { AchievementType, ActivityRecord } from "../sync/types";

export const getDailySolvedActivities = (activities: ActivityRecord[]): ActivityRecord[] => {
  return activities
    .filter((item) => item.mode === "daily" && item.solved)
    .sort((a, b) => a.date.localeCompare(b.date));
};

export const calculateCurrentStreak = (activities: ActivityRecord[], today = getTodayDateKey()): number => {
  const solvedMap = new Map(getDailySolvedActivities(activities).map((item) => [item.date, true]));
  let streak = 0;
  let cursor = today;

  while (solvedMap.get(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }

  return streak;
};

export const calculateBestStreak = (activities: ActivityRecord[]): number => {
  const solvedDates = getDailySolvedActivities(activities).map((item) => item.date);
  if (!solvedDates.length) {
    return 0;
  }

  let best = 1;
  let run = 1;

  for (let index = 1; index < solvedDates.length; index += 1) {
    const diff = diffDays(solvedDates[index - 1], solvedDates[index]);
    if (diff === 1) {
      run += 1;
      best = Math.max(best, run);
    } else if (diff > 1) {
      run = 1;
    }
  }

  return best;
};

export const listUnlockedMilestones = (streak: number): number[] => {
  return [7, 30, 100].filter((milestone) => streak >= milestone);
};

export const getAchievementCandidates = (
  currentStreak: number,
  isPerfect: boolean,
  practiceSolvedCount: number
): AchievementType[] => {
  const events: AchievementType[] = [];

  if (currentStreak >= 7) {
    events.push("streak_7");
  }
  if (currentStreak >= 30) {
    events.push("streak_30");
  }
  if (currentStreak >= 100) {
    events.push("streak_100");
  }
  if (isPerfect) {
    events.push("perfect_day");
  }
  if (practiceSolvedCount >= 2) {
    events.push("consistency_master");
  }

  return events;
};
