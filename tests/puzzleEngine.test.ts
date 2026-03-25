import {
  applyDeductionMove,
  buildShareCard,
  calculateScore,
  createEmptyDeductionBoard,
  generatePuzzle,
  getHintAction,
  isDeductionBoardComplete
} from "../src/features/puzzle/puzzleEngine";
import type { DeductionPuzzle, SignalPatternPuzzle } from "../src/features/puzzle/types";

describe("puzzle engine", () => {
  test("returns deterministic daily puzzles for the same date", () => {
    const first = generatePuzzle({ dateKey: "2026-03-07", mode: "daily" });
    const second = generatePuzzle({ dateKey: "2026-03-07", mode: "daily" });

    expect(first.kind).toBe("deduction-grid");
    expect(first.id).toBe(second.id);
    expect(first.seed).toBe(second.seed);
    expect(first.answerIndex).toBe(second.answerIndex);
  });

  test("honors an explicit seed override", () => {
    const puzzle = generatePuzzle({
      dateKey: "2026-03-07",
      mode: "practice",
      practiceIndex: 2,
      seedOverride: "server-seed-override"
    });

    expect(puzzle.seed).toBe("server-seed-override");
    expect(puzzle.id).toContain("server-s");
  });

  test("ships the intended puzzle kinds by mode", () => {
    const daily = generatePuzzle({ dateKey: "2026-03-07", mode: "daily" });
    const practiceDeduction = generatePuzzle({ dateKey: "2026-03-07", mode: "practice", practiceIndex: 0 });
    const practicePattern = generatePuzzle({ dateKey: "2026-03-07", mode: "practice", practiceIndex: 1 });
    const sprint = generatePuzzle({ dateKey: "2026-03-07", mode: "sprint", practiceIndex: 0 });

    expect(daily.kind).toBe("deduction-grid");
    expect(practiceDeduction.kind).toBe("deduction-grid");
    expect(practicePattern.kind).toBe("signal-pattern");
    expect(sprint.kind).toBe("signal-pattern");
  });

  test("rejects a tampered deduction board with conflicting confirmations", () => {
    const puzzle = generatePuzzle({ dateKey: "2026-03-07", mode: "daily" }) as DeductionPuzzle;
    const board = createEmptyDeductionBoard(puzzle);
    const correctColumnIndex = puzzle.solutionColumnByRow[0]!;
    const tamperedColumnIndex = (correctColumnIndex + 1) % puzzle.visual.columns.length;
    board[0]![tamperedColumnIndex] = "yes";

    const result = applyDeductionMove(puzzle, board, 0, correctColumnIndex);

    expect(result.changed).toBe(false);
    expect(result.error).toContain("existing confirmation");
  });

  test("marks a deduction board complete when every correct owner is locked", () => {
    const puzzle = generatePuzzle({ dateKey: "2026-03-07", mode: "daily" }) as DeductionPuzzle;
    let board = createEmptyDeductionBoard(puzzle);

    puzzle.solutionColumnByRow.forEach((columnIndex, rowIndex) => {
      const result = applyDeductionMove(puzzle, board, rowIndex, columnIndex);
      expect(result.changed).toBe(true);
      board = result.board;
    });

    expect(isDeductionBoardComplete(puzzle, board)).toBe(true);
  });

  test("returns useful hint actions for both puzzle systems", () => {
    const deduction = generatePuzzle({ dateKey: "2026-03-07", mode: "daily" }) as DeductionPuzzle;
    const deductionHint = getHintAction(deduction, createEmptyDeductionBoard(deduction), null, []);
    expect(deductionHint).toEqual(
      expect.objectContaining({
        type: "deduction-no"
      })
    );

    const signal = generatePuzzle({ dateKey: "2026-03-07", mode: "sprint", practiceIndex: 0 }) as SignalPatternPuzzle;
    const selectedWrongOption = signal.options.findIndex((_, index) => index !== signal.answerIndex);
    const signalHint = getHintAction(signal, null, selectedWrongOption, []);
    expect(signalHint).toEqual(
      expect.objectContaining({
        type: "signal-block"
      })
    );
    expect(signalHint?.type === "signal-block" ? signalHint.optionIndex : -1).not.toBe(signal.answerIndex);
    expect(signalHint?.type === "signal-block" ? signalHint.optionIndex : -1).not.toBe(selectedWrongOption);
  });

  test("applies penalties and perfect bonus in scoring", () => {
    const perfect = calculateScore("daily", 3, true, 80, 1, false);
    const practice = calculateScore("practice", 3, true, 80, 1, false);
    const penalized = calculateScore("daily", 3, true, 220, 3, true);
    const failed = calculateScore("daily", 2, false, 95, 4, true);

    expect(perfect.isPerfect).toBe(true);
    expect(practice.isPerfect).toBe(false);
    expect(perfect.score).toBeGreaterThan(practice.score);
    expect(penalized.score).toBeLessThan(perfect.score);
    expect(failed.score).toBe(0);
  });

  test("builds share cards with solved and unsolved markers", () => {
    const solvedCard = buildShareCard("2026-03-07", true, 120, 5, 3);
    const unsolvedCard = buildShareCard("2026-03-08", false, 0, 0, 2);

    expect(solvedCard).toContain("🟦");
    expect(solvedCard).toContain("Score: 120");
    expect(unsolvedCard).toContain("⬜");
    expect(unsolvedCard).toContain("Streak: 0");
  });
});
