import crypto from "crypto-js";
import type {
  DeductionBoardState,
  DeductionMoveResult,
  DeductionPuzzle,
  GeneratedPuzzle,
  HintAction,
  PuzzleDifficulty,
  PuzzleGenerationInput,
  PuzzleGlyph,
  PuzzleGlyphColor,
  PuzzleGlyphShape,
  PuzzleMode,
  PuzzleResult,
  SignalPatternPuzzle
} from "./types";

type Random = () => number;

const PUBLIC_GENERATOR_KEY = "bluestock-daily-logic-v2";
const DAILY_DIFFICULTY: PuzzleDifficulty = 3;
const SPRINT_DIFFICULTY: PuzzleDifficulty = 2;
const DEFAULT_PRACTICE_DIFFICULTY: PuzzleDifficulty = 2;

const personaPool = [
  "Asha",
  "Rohan",
  "Mira",
  "Dev",
  "Nila",
  "Kian",
  "Tara",
  "Rey"
] as const;

const briefPool = [
  "Aurora",
  "Beacon",
  "Cinder",
  "Drift",
  "Ember",
  "Flux",
  "Halo",
  "Iris"
] as const;

const glyphShapes: PuzzleGlyphShape[] = ["bar", "ring", "triangle", "square"];
const glyphColors: PuzzleGlyphColor[] = ["primary", "accent", "deep", "cobalt"];
const glyphRotations: Array<0 | 45 | 90 | 135> = [0, 45, 90, 135];

const normalizeDifficulty = (value?: number): PuzzleDifficulty => {
  if (value === 1 || value === 2 || value === 3) {
    return value;
  }
  return DEFAULT_PRACTICE_DIFFICULTY;
};

const hashSeed = (value: string): number => {
  const hash = crypto.HmacSHA256(value, PUBLIC_GENERATOR_KEY).toString(crypto.enc.Hex).slice(0, 8);
  return Number.parseInt(hash, 16) || 305419896;
};

const createRng = (seed: string): Random => {
  let state = hashSeed(seed);
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return ((state >>> 0) % 1_000_000) / 1_000_000;
  };
};

const randomInt = (random: Random, min: number, max: number): number => {
  return Math.floor(random() * (max - min + 1)) + min;
};

const shuffleDeterministic = <T>(items: readonly T[], random: Random): T[] => {
  const clone = [...items];
  for (let index = clone.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [clone[index], clone[swapIndex]] = [clone[swapIndex]!, clone[index]!];
  }
  return clone;
};

const cycleDifficulty = (random: Random): PuzzleDifficulty => {
  const value = randomInt(random, 1, 3);
  return normalizeDifficulty(value);
};

const buildSeed = (input: PuzzleGenerationInput): string => {
  if (input.seedOverride) {
    return input.seedOverride;
  }

  const modeSuffix =
    input.mode === "daily"
      ? "daily:deduction"
      : input.mode === "practice"
        ? `practice:${input.practiceIndex ?? 0}`
        : `sprint:${input.practiceIndex ?? 0}`;

  return crypto.HmacSHA256(`${input.dateKey}:${modeSuffix}`, PUBLIC_GENERATOR_KEY).toString(crypto.enc.Hex);
};

const buildEmptyBoard = (rowCount: number, columnCount: number): DeductionBoardState => {
  return Array.from({ length: rowCount }, () => Array.from({ length: columnCount }, () => "unknown" as const));
};

const glyphLabel = (glyph: PuzzleGlyph): string => {
  const tone = glyph.color.charAt(0).toUpperCase() + glyph.color.slice(1);
  const shape = glyph.shape.charAt(0).toUpperCase() + glyph.shape.slice(1);
  return `${tone} ${shape}`;
};

const createGlyph = (
  shape: PuzzleGlyphShape,
  color: PuzzleGlyphColor,
  rotation: 0 | 45 | 90 | 135,
  filled: boolean
): PuzzleGlyph => ({
  shape,
  color,
  rotation,
  filled
});

const buildSignalPattern = (random: Random): SignalPatternPuzzle => {
  const baseShape = randomInt(random, 0, glyphShapes.length - 1);
  const baseColor = randomInt(random, 0, glyphColors.length - 1);
  const baseRotation = randomInt(random, 0, glyphRotations.length - 1);

  const createCell = (row: number, column: number): PuzzleGlyph => {
    return createGlyph(
      glyphShapes[(baseShape + row + column) % glyphShapes.length]!,
      glyphColors[(baseColor + row) % glyphColors.length]!,
      glyphRotations[(baseRotation + column) % glyphRotations.length]!,
      (row + column) % 2 === 0
    );
  };

  const answer = createCell(2, 2);
  const cells = Array.from({ length: 9 }, (_, index) => {
    const row = Math.floor(index / 3);
    const column = index % 3;
    return row === 2 && column === 2 ? null : createCell(row, column);
  });

  const distractorPool = [
    createGlyph(answer.shape, glyphColors[(glyphColors.indexOf(answer.color) + 1) % glyphColors.length]!, answer.rotation, answer.filled),
    createGlyph(glyphShapes[(glyphShapes.indexOf(answer.shape) + 1) % glyphShapes.length]!, answer.color, answer.rotation, answer.filled),
    createGlyph(answer.shape, answer.color, glyphRotations[(glyphRotations.indexOf(answer.rotation) + 1) % glyphRotations.length]!, answer.filled),
    createGlyph(answer.shape, answer.color, answer.rotation, !answer.filled)
  ];

  const optionGlyphs = shuffleDeterministic([answer, ...distractorPool].slice(0, 4), random);
  const answerIndex = optionGlyphs.findIndex((glyph) => JSON.stringify(glyph) === JSON.stringify(answer));

  return {
    id: `signal-pattern-${hashSeed(JSON.stringify(optionGlyphs))}`,
    seed: "",
    mode: "practice",
    kind: "signal-pattern",
    category: "pattern",
    title: "Signal Pattern",
    prompt: "Study the signal board and identify the missing final tile.",
    explanation: "Each row shifts the shape while each column rotates the signal. The missing tile continues both rules.",
    difficulty: 2,
    options: optionGlyphs.map(glyphLabel),
    answerIndex,
    visual: {
      kind: "signal-pattern",
      cells,
      optionGlyphs
    }
  };
};

const buildDeductionPuzzle = (random: Random, difficulty: PuzzleDifficulty): DeductionPuzzle => {
  const rows = shuffleDeterministic(personaPool, random).slice(0, 4);
  const columns = shuffleDeterministic(briefPool, random).slice(0, 4);
  const solutionColumnByRow = shuffleDeterministic([0, 1, 2, 3], random);
  const directRows = shuffleDeterministic([0, 1, 2, 3], random).slice(0, difficulty === 1 ? 1 : 2);
  const unresolvedRows = [0, 1, 2, 3].filter((index) => !directRows.includes(index));
  const remainingColumns = [0, 1, 2, 3].filter((columnIndex) => !directRows.some((rowIndex) => solutionColumnByRow[rowIndex] === columnIndex));
  const targetColumnIndex = randomInt(random, 0, columns.length - 1);
  const answerRowIndex = solutionColumnByRow.findIndex((columnIndex) => columnIndex === targetColumnIndex);

  const clues: DeductionPuzzle["visual"]["clues"] = directRows.map((rowIndex, clueIndex) => ({
    id: `direct-${clueIndex}`,
    text: `${rows[rowIndex]} owns the ${columns[solutionColumnByRow[rowIndex]!]} brief.`,
    emphasis: true
  }));

  unresolvedRows.forEach((rowIndex, unresolvedIndex) => {
    const wrongColumn = remainingColumns.find((columnIndex) => columnIndex !== solutionColumnByRow[rowIndex]) ?? ((solutionColumnByRow[rowIndex] + 1) % 4);
    clues.push({
      id: `exclude-${unresolvedIndex}`,
      text: `${rows[rowIndex]} is not on ${columns[wrongColumn]!}.`
    });
  });

  clues.push({
    id: "target-a",
    text: `The ${columns[targetColumnIndex]} brief is not assigned to ${rows[(answerRowIndex + 1) % 4]!}.`
  });
  clues.push({
    id: "target-b",
    text: `The ${columns[targetColumnIndex]} brief is not assigned to ${rows[(answerRowIndex + 2) % 4]!}.`
  });

  return {
    id: `deduction-grid-${hashSeed(rows.join(":"))}`,
    seed: "",
    mode: "daily",
    kind: "deduction-grid",
    category: "deduction",
    title: "Daily Deduction Board",
    prompt: `Resolve the board, then answer: who owns the ${columns[targetColumnIndex]} brief?`,
    explanation: `Once the anchored placements and exclusions settle, ${rows[answerRowIndex]} is the only possible owner of ${columns[targetColumnIndex]}.`,
    difficulty,
    options: rows,
    answerIndex: answerRowIndex,
    targetColumnIndex,
    solutionColumnByRow,
    visual: {
      kind: "deduction-grid",
      rows,
      columns,
      clues
    }
  };
};

const withSeedAndMode = <TPuzzle extends GeneratedPuzzle>(puzzle: TPuzzle, seed: string, mode: PuzzleMode, difficulty: PuzzleDifficulty): TPuzzle => {
  return {
    ...puzzle,
    id: `${puzzle.id}-${seed.slice(0, 8)}`,
    seed,
    mode,
    difficulty
  };
};

export const createEmptyDeductionBoard = (puzzle: DeductionPuzzle): DeductionBoardState => {
  return buildEmptyBoard(puzzle.visual.rows.length, puzzle.visual.columns.length);
};

const cloneBoard = (board: DeductionBoardState): DeductionBoardState => board.map((row) => [...row]);

export const applyDeductionMove = (
  puzzle: DeductionPuzzle,
  board: DeductionBoardState,
  rowIndex: number,
  columnIndex: number
): DeductionMoveResult => {
  const next = cloneBoard(board);
  const current = next[rowIndex]?.[columnIndex] ?? "unknown";
  const correctColumn = puzzle.solutionColumnByRow[rowIndex];
  const desired = current === "unknown" ? (correctColumn === columnIndex ? "yes" : "no") : "unknown";

  if (desired === "no" && correctColumn === columnIndex) {
    return {
      board,
      changed: false,
      error: "That rejection breaks the clue set."
    };
  }

  if (desired === "yes" && correctColumn !== columnIndex) {
    return {
      board,
      changed: false,
      error: "That confirmation conflicts with the verified solution."
    };
  }

  if (desired === "yes") {
    const rowConflict = next[rowIndex]?.some((value, index) => value === "yes" && index !== columnIndex);
    const columnConflict = next.some((row, index) => index !== rowIndex && row[columnIndex] === "yes");
    if (rowConflict || columnConflict) {
      return {
        board,
        changed: false,
        error: "Clear the existing confirmation in that row or column first."
      };
    }

    for (let index = 0; index < next[rowIndex]!.length; index += 1) {
      next[rowIndex]![index] = index === columnIndex ? "yes" : "no";
    }

    for (let index = 0; index < next.length; index += 1) {
      if (index !== rowIndex) {
        next[index]![columnIndex] = "no";
      }
    }
  } else {
    next[rowIndex]![columnIndex] = desired;
  }

  return {
    board: next,
    changed: true,
    applied: {
      rowIndex,
      columnIndex,
      value: desired
    }
  };
};

export const isDeductionBoardComplete = (puzzle: DeductionPuzzle, board: DeductionBoardState): boolean => {
  return puzzle.solutionColumnByRow.every((columnIndex, rowIndex) => board[rowIndex]?.[columnIndex] === "yes");
};

export const calculateScore = (
  mode: PuzzleMode,
  difficulty: number,
  solved: boolean,
  timeTakenSeconds: number,
  attempts: number,
  hintUsed: boolean
): PuzzleResult => {
  const normalizedDifficulty = normalizeDifficulty(difficulty);

  if (!solved) {
    return {
      solved: false,
      score: 0,
      timeTaken: timeTakenSeconds,
      attempts,
      hintUsed,
      isPerfect: false
    };
  }

  const base = 120;
  const difficultyBonus = normalizedDifficulty === 1 ? 0 : normalizedDifficulty === 2 ? 20 : 40;
  const timeMultiplier = timeTakenSeconds <= 90 ? 1.25 : timeTakenSeconds <= 180 ? 1.1 : timeTakenSeconds <= 300 ? 1 : 0.9;
  const attemptPenalty = Math.max(0, attempts - 1) * 12;
  const hintPenalty = hintUsed ? 18 : 0;
  const isPerfect = mode === "daily" && attempts === 1 && !hintUsed;
  const perfectBonus = isPerfect ? 25 : 0;
  const score = Math.max(10, Math.min(300, Math.round((base + difficultyBonus - attemptPenalty - hintPenalty) * timeMultiplier + perfectBonus)));

  return {
    solved: true,
    score,
    timeTaken: timeTakenSeconds,
    attempts,
    hintUsed,
    isPerfect
  };
};

export const getHintAction = (
  puzzle: GeneratedPuzzle,
  board: DeductionBoardState | null,
  selected: number | null,
  blocked: number[]
): HintAction | null => {
  if (puzzle.kind === "deduction-grid") {
    const workingBoard = board ?? createEmptyDeductionBoard(puzzle);
    for (let rowIndex = 0; rowIndex < workingBoard.length; rowIndex += 1) {
      for (let columnIndex = 0; columnIndex < workingBoard[rowIndex]!.length; columnIndex += 1) {
        if (workingBoard[rowIndex]![columnIndex] !== "unknown") {
          continue;
        }
        if (puzzle.solutionColumnByRow[rowIndex] !== columnIndex) {
          return { type: "deduction-no", rowIndex, columnIndex };
        }
      }
    }
    return null;
  }

  for (let index = 0; index < puzzle.options.length; index += 1) {
    if (index === puzzle.answerIndex || blocked.includes(index) || selected === index) {
      continue;
    }
    return { type: "signal-block", optionIndex: index };
  }

  return null;
};

export const buildShareCard = (dateKey: string, solved: boolean, score: number, streak: number, difficulty: number): string => {
  const row = solved ? "🟦🟦🟦🟦" : "⬜⬜⬜⬜";
  return [
    `Bluestock Daily Logic | ${dateKey}`,
    row,
    `Score: ${score}`,
    `Streak: ${streak}`,
    `Difficulty: D${normalizeDifficulty(difficulty)}`
  ].join("\n");
};

export const generatePuzzle = (input: PuzzleGenerationInput): GeneratedPuzzle => {
  const seed = buildSeed(input);
  const random = createRng(seed);
  const difficulty =
    input.mode === "daily"
      ? DAILY_DIFFICULTY
      : input.mode === "sprint"
        ? SPRINT_DIFFICULTY
        : input.targetDifficulty ?? cycleDifficulty(random);

  if (input.mode === "sprint" || (input.mode === "practice" && ((input.practiceIndex ?? 0) % 2 === 1))) {
    return withSeedAndMode(buildSignalPattern(random), seed, input.mode, difficulty);
  }

  return withSeedAndMode(buildDeductionPuzzle(random, difficulty), seed, input.mode, difficulty);
};
