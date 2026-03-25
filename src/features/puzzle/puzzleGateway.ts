import { addDays } from "../../lib/date";
import type { DeductionBoardState, DeductionPuzzle, GeneratedPuzzle, HintAction, PuzzleGenerationInput, PuzzleMode } from "./types";

let puzzleModulePromise: Promise<typeof import("./puzzleEngine")> | null = null;
const puzzleCache = new Map<string, GeneratedPuzzle>();

const toCacheKey = (input: PuzzleGenerationInput): string => {
  return `${input.mode}:${input.dateKey}:${input.practiceIndex ?? 0}:${input.targetDifficulty ?? "auto"}:${input.seedOverride ?? "default"}`;
};

const loadPuzzleModule = async (): Promise<typeof import("./puzzleEngine")> => {
  if (!puzzleModulePromise) {
    puzzleModulePromise = import("./puzzleEngine");
  }

  return puzzleModulePromise;
};

export const puzzleApi = {
  generatePuzzle: async (input: PuzzleGenerationInput) => {
    const cacheKey = toCacheKey(input);
    const cached = puzzleCache.get(cacheKey);
    if (cached) {
      return cached;
    }
    const module = await loadPuzzleModule();
    const puzzle = module.generatePuzzle(input);
    puzzleCache.set(cacheKey, puzzle);
    return puzzle;
  },
  calculateScore: async (
    mode: PuzzleMode,
    difficulty: number,
    solved: boolean,
    timeTakenSeconds: number,
    attempts: number,
    hintUsed: boolean
  ) => {
    const module = await loadPuzzleModule();
    return module.calculateScore(mode, difficulty, solved, timeTakenSeconds, attempts, hintUsed);
  },
  createEmptyDeductionBoard: async (puzzle: DeductionPuzzle): Promise<DeductionBoardState> => {
    const module = await loadPuzzleModule();
    return module.createEmptyDeductionBoard(puzzle);
  },
  applyDeductionMove: async (puzzle: DeductionPuzzle, board: DeductionBoardState, rowIndex: number, columnIndex: number) => {
    const module = await loadPuzzleModule();
    return module.applyDeductionMove(puzzle, board, rowIndex, columnIndex);
  },
  isDeductionBoardComplete: async (puzzle: DeductionPuzzle, board: DeductionBoardState) => {
    const module = await loadPuzzleModule();
    return module.isDeductionBoardComplete(puzzle, board);
  },
  getHintAction: async (
    puzzle: GeneratedPuzzle,
    board: DeductionBoardState | null,
    selected: number | null,
    blocked: number[]
  ): Promise<HintAction | null> => {
    const module = await loadPuzzleModule();
    return module.getHintAction(puzzle, board, selected, blocked);
  },
  buildShareCard: async (
    dateKey: string,
    solved: boolean,
    score: number,
    streak: number,
    difficulty: number
  ) => {
    const module = await loadPuzzleModule();
    return module.buildShareCard(dateKey, solved, score, streak, difficulty);
  },
  prefetchDailyWindow: async (
    startDateKey: string,
    days = 8,
    seedMap: Record<string, string> = {}
  ): Promise<GeneratedPuzzle[]> => {
    const module = await loadPuzzleModule();
    const normalizedDays = Math.max(1, Math.floor(days));
    const prefetched: GeneratedPuzzle[] = [];

    for (let offset = 0; offset < normalizedDays; offset += 1) {
      const dateKey = addDays(startDateKey, offset);
      const input: PuzzleGenerationInput = { dateKey, mode: "daily", seedOverride: seedMap[dateKey] };
      const cacheKey = toCacheKey(input);
      const cached = puzzleCache.get(cacheKey);
      if (cached) {
        prefetched.push(cached);
        continue;
      }
      const puzzle = module.generatePuzzle(input);
      puzzleCache.set(cacheKey, puzzle);
      prefetched.push(puzzle);
    }

    return prefetched;
  }
};
