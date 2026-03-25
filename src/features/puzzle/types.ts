export type PuzzleMode = "daily" | "practice" | "sprint";

export type PuzzleDifficulty = 1 | 2 | 3;

export type PuzzleKind = "deduction-grid" | "signal-pattern";

export type PuzzleCategory = "deduction" | "pattern";

export type PuzzleGlyphShape = "bar" | "ring" | "triangle" | "square";
export type PuzzleGlyphColor = "primary" | "accent" | "deep" | "cobalt";

export type PuzzleGlyph = {
  shape: PuzzleGlyphShape;
  color: PuzzleGlyphColor;
  rotation: 0 | 45 | 90 | 135;
  filled: boolean;
};

export type DeductionMark = "unknown" | "no" | "yes";

export type DeductionClue = {
  id: string;
  text: string;
  emphasis?: boolean;
};

export type DeductionVisual = {
  kind: "deduction-grid";
  rows: string[];
  columns: string[];
  clues: DeductionClue[];
};

export type SignalPatternVisual = {
  kind: "signal-pattern";
  cells: Array<PuzzleGlyph | null>;
  optionGlyphs: PuzzleGlyph[];
};

export type PuzzleVisual = DeductionVisual | SignalPatternVisual;

export type PuzzleResult = {
  solved: boolean;
  score: number;
  timeTaken: number;
  attempts: number;
  hintUsed: boolean;
  isPerfect: boolean;
};

export type BaseGeneratedPuzzle = {
  id: string;
  seed: string;
  mode: PuzzleMode;
  kind: PuzzleKind;
  prompt: string;
  title: string;
  explanation: string;
  difficulty: PuzzleDifficulty;
  category: PuzzleCategory;
  options: string[];
  answerIndex: number;
  visual: PuzzleVisual;
};

export type DeductionPuzzle = BaseGeneratedPuzzle & {
  kind: "deduction-grid";
  category: "deduction";
  visual: DeductionVisual;
  solutionColumnByRow: number[];
  targetColumnIndex: number;
};

export type SignalPatternPuzzle = BaseGeneratedPuzzle & {
  kind: "signal-pattern";
  category: "pattern";
  visual: SignalPatternVisual;
};

export type GeneratedPuzzle = DeductionPuzzle | SignalPatternPuzzle;

export type PuzzleGenerationInput = {
  dateKey: string;
  mode: PuzzleMode;
  practiceIndex?: number;
  targetDifficulty?: PuzzleDifficulty;
  seedOverride?: string;
};

export type DeductionBoardState = DeductionMark[][];

export type PuzzleProgressSnapshot = {
  id: string;
  date: string;
  mode: PuzzleMode;
  puzzleId: string;
  puzzleKind: PuzzleKind;
  selectedOption: number | null;
  blockedOptions: number[];
  attempts: number;
  hintUsed: boolean;
  startedAt: number | null;
  elapsedMs: number;
  deductionBoard?: DeductionBoardState;
  lastUpdatedAt: number;
};

export type HintAction =
  | {
      type: "deduction-no";
      rowIndex: number;
      columnIndex: number;
    }
  | {
      type: "signal-block";
      optionIndex: number;
    };

export type DeductionMoveResult = {
  board: DeductionBoardState;
  changed: boolean;
  error?: string;
  applied?: {
    rowIndex: number;
    columnIndex: number;
    value: DeductionMark;
  };
};
