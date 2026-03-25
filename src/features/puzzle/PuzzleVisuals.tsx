import type { DeductionBoardState, GeneratedPuzzle, PuzzleGlyph } from "./types";

const glyphClass = (glyph: PuzzleGlyph): string => {
  return [
    "signal-glyph",
    `shape-${glyph.shape}`,
    `tone-${glyph.color}`,
    glyph.filled ? "filled" : "outline",
    `rot-${glyph.rotation}`
  ].join(" ");
};

const renderGlyph = (glyph: PuzzleGlyph): JSX.Element => {
  return <span aria-hidden="true" className={glyphClass(glyph)} />;
};

export const PuzzleVisuals = ({
  puzzle,
  deductionBoard,
  onDeductionToggle,
  disabled
}: {
  puzzle: GeneratedPuzzle;
  deductionBoard?: DeductionBoardState | null;
  onDeductionToggle?: (rowIndex: number, columnIndex: number) => void;
  disabled?: boolean;
}): JSX.Element | null => {
  if (puzzle.kind === "signal-pattern") {
    return (
      <div className="visual-frame" aria-label="Signal pattern board">
        <div className="signal-board">
          {puzzle.visual.cells.map((glyph, index) => (
            <div key={index} className={`signal-board-cell ${glyph ? "filled" : "missing"}`}>
              {glyph ? renderGlyph(glyph) : <span className="signal-missing">?</span>}
            </div>
          ))}
        </div>
      </div>
    );
  }

  const board = deductionBoard ?? puzzle.visual.rows.map(() => puzzle.visual.columns.map(() => "unknown" as const));

  return (
    <div className="visual-frame" aria-label="Deduction board">
      <div className="deduction-clue-list" role="list">
        {puzzle.visual.clues.map((clue) => (
          <div key={clue.id} className={`deduction-clue ${clue.emphasis ? "emphasis" : ""}`} role="listitem">
            <span className="clue-index">{clue.id.replace(/[^0-9]/g, "") || "•"}</span>
            <span>{clue.text}</span>
          </div>
        ))}
      </div>
      <div className="deduction-grid-wrap">
        <div className="deduction-grid-head">
          <span className="deduction-axis-label">People</span>
          {puzzle.visual.columns.map((column) => (
            <span key={column} className="deduction-col-label">
              {column}
            </span>
          ))}
        </div>
        <div className="deduction-grid-body">
          {puzzle.visual.rows.map((row, rowIndex) => (
            <div key={row} className="deduction-grid-row">
              <span className="deduction-row-label">{row}</span>
              {puzzle.visual.columns.map((column, columnIndex) => {
                const state = board[rowIndex]?.[columnIndex] ?? "unknown";
                return (
                  <button
                    key={`${row}-${column}`}
                    type="button"
                    className={`deduction-cell state-${state}`}
                    onClick={() => onDeductionToggle?.(rowIndex, columnIndex)}
                    disabled={disabled}
                    aria-label={`${row}, ${column}, ${state}`}
                  >
                    {state === "yes" ? "✓" : state === "no" ? "×" : "•"}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const PuzzleOptionVisual = ({ puzzle, optionIndex }: { puzzle: GeneratedPuzzle; optionIndex: number }): JSX.Element | null => {
  if (puzzle.kind !== "signal-pattern") {
    return null;
  }

  const glyph = puzzle.visual.optionGlyphs[optionIndex];
  return glyph ? <span className="option-visual">{renderGlyph(glyph)}</span> : null;
};
