import dayjs from "dayjs";
import isLeapYearPlugin from "dayjs/plugin/isLeapYear";

dayjs.extend(isLeapYearPlugin);

const clampWeekStart = (weekStartsOn: number): number => ((weekStartsOn % 7) + 7) % 7;
const asDay = (value: string | Date): dayjs.Dayjs => dayjs(value);

export const toDateKey = (date: Date): string => asDay(date).format("YYYY-MM-DD");

export const parseDateKey = (dateKey: string): Date => asDay(dateKey).toDate();

export const getTodayDateKey = (): string => dayjs().format("YYYY-MM-DD");

export const addDays = (dateKey: string, days: number): string => asDay(dateKey).add(days, "day").format("YYYY-MM-DD");

export const diffDays = (fromDateKey: string, toDateKeyValue: string): number => {
  return asDay(toDateKeyValue).startOf("day").diff(asDay(fromDateKey).startOf("day"), "day");
};

export const getYearFromDateKey = (dateKey: string): number => asDay(dateKey).year();

export const getYearBounds = (year: number): { start: string; end: string } => {
  const start = dayjs().year(year).startOf("year");
  return {
    start: start.format("YYYY-MM-DD"),
    end: start.endOf("year").format("YYYY-MM-DD")
  };
};

export const generateYearDates = (year: number): string[] => {
  const start = dayjs().year(year).startOf("year");
  const totalDays = start.isLeapYear() ? 366 : 365;
  return Array.from({ length: totalDays }, (_, index) => start.add(index, "day").format("YYYY-MM-DD"));
};

export const isLeapYear = (year: number): boolean => dayjs().year(year).isLeapYear();

export const getWeekday = (dateKey: string): number => asDay(dateKey).day();

export const getWeekStartDateKey = (dateKey: string, weekStartsOn = 0): string => {
  const normalizedStart = clampWeekStart(weekStartsOn);
  const current = asDay(dateKey);
  const offset = (current.day() - normalizedStart + 7) % 7;
  return current.subtract(offset, "day").format("YYYY-MM-DD");
};

export const getWeekEndDateKey = (dateKey: string, weekStartsOn = 0): string => addDays(getWeekStartDateKey(dateKey, weekStartsOn), 6);

export const generateYearHeatmapDates = (year: number, weekStartsOn = 0): string[] => {
  const bounds = getYearBounds(year);
  const start = getWeekStartDateKey(bounds.start, weekStartsOn);
  const end = getWeekEndDateKey(bounds.end, weekStartsOn);
  const totalDays = diffDays(start, end) + 1;
  return Array.from({ length: totalDays }, (_, index) => addDays(start, index));
};

export const formatFriendlyDate = (dateKey: string): string => {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric"
  }).format(parseDateKey(dateKey));
};

export const formatMonthDay = (dateKey: string): string => {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric"
  }).format(parseDateKey(dateKey));
};

export const isSameDateKey = (a: string, b: string): boolean => a === b;
