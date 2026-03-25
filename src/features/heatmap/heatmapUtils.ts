import { formatMonthDay, generateYearHeatmapDates, getTodayDateKey, getYearFromDateKey } from "../../lib/date";
import type { ActivityRecord } from "../sync/types";

export type HeatmapCell = {
  date: string;
  level: 0 | 1 | 2 | 3 | 4;
  solved: boolean;
  score: number;
  difficulty: number;
  timeTaken: number;
  mode: "daily" | "practice" | "sprint";
  isInYear: boolean;
  isToday: boolean;
};

export const heatmapLevelToColor: Record<HeatmapCell["level"], string> = {
  0: "#F6F5F5",
  1: "#DDF2FD",
  2: "#C2D9FF",
  3: "#525CEB",
  4: "#190482"
};

const getLevelFromActivity = (activity?: ActivityRecord): HeatmapCell["level"] => {
  if (!activity || !activity.solved) {
    return 0;
  }
  if (activity.isPerfect || activity.score >= 135) {
    return 4;
  }
  if (activity.difficulty === 3) {
    return 3;
  }
  if (activity.difficulty === 2) {
    return 2;
  }
  return 1;
};

export const buildHeatmapCells = (
  year: number,
  activities: ActivityRecord[],
  todayDateKey: string = getTodayDateKey()
): HeatmapCell[] => {
  const dailyMap = new Map(
    activities
      .filter((row) => row.mode === "daily")
      .map((row) => [row.date, row])
  );

  return generateYearHeatmapDates(year).map((date) => {
    const activity = dailyMap.get(date);
    const isInYear = getYearFromDateKey(date) === year;
    const isToday = date === todayDateKey;
    return {
      date,
      level: isInYear ? getLevelFromActivity(activity) : 0,
      solved: activity?.solved ?? false,
      score: activity?.score ?? 0,
      difficulty: activity?.difficulty ?? 0,
      timeTaken: activity?.timeTaken ?? 0,
      mode: activity?.mode ?? "daily",
      isInYear,
      isToday
    };
  });
};

export const groupHeatmapByWeek = (cells: HeatmapCell[]): HeatmapCell[][] => {
  const columns: HeatmapCell[][] = [];

  cells.forEach((cell, index) => {
    const weekIndex = Math.floor(index / 7);
    if (!columns[weekIndex]) {
      columns[weekIndex] = [];
    }
    columns[weekIndex].push(cell);
  });

  return columns;
};

export const getHeatmapTooltip = (cell: HeatmapCell): string => {
  if (!cell.isInYear) {
    return `${formatMonthDay(cell.date)}: Outside selected year`;
  }

  if (!cell.solved) {
    return `${formatMonthDay(cell.date)}: Not solved`;
  }

  return `${formatMonthDay(cell.date)}: score ${cell.score}, ${cell.timeTaken}s, difficulty ${cell.difficulty}`;
};
