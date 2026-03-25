import { useCallback, useEffect } from "react";
import { PuzzleOptionVisual, PuzzleVisuals } from "./PuzzleVisuals";
import type { DeductionBoardState, GeneratedPuzzle, PuzzleMode } from "./types";

type PuzzleCardProps = {
  puzzle: GeneratedPuzzle;
  mode: PuzzleMode;
  deductionBoard?: DeductionBoardState | null;
  selectedOption: number | null;
  blockedOptions: number[];
  attempts: number;
  hintUsed: boolean;
  onSelect: (index: number) => void;
  onSubmit: () => void;
  onUseHint: () => void;
  onDeductionToggle?: (rowIndex: number, columnIndex: number) => void;
  disabled: boolean;
  statusText: string;
  remainingHints: number;
  boardComplete?: boolean;
  headerMetricLabel?: string;
  headerMetricValue?: string;
};

const categoryIcon: Record<GeneratedPuzzle["category"], string> = {
  deduction: "fa-solid fa-table-cells-large",
  pattern: "bi bi-stars"
};

export const PuzzleCard = ({
  puzzle,
  mode,
  deductionBoard,
  selectedOption,
  blockedOptions,
  attempts,
  hintUsed,
  onSelect,
  onSubmit,
  onUseHint,
  onDeductionToggle,
  disabled,
  statusText,
  remainingHints,
  boardComplete = true,
  headerMetricLabel = "Seed",
  headerMetricValue = "--"
}: PuzzleCardProps): JSX.Element => {
  const canUseHint = !disabled && !hintUsed && remainingHints > 0 && blockedOptions.length < puzzle.options.length - 1;
  const canSubmit = !disabled && selectedOption !== null && boardComplete;

  const onKeydown = useCallback(
    (event: KeyboardEvent): void => {
      const target = event.target as HTMLElement | null;
      if (target?.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName ?? "")) {
        return;
      }

      const key = event.key.toLowerCase();
      const letterToIndex: Record<string, number> = { a: 0, b: 1, c: 2, d: 3 };
      const optionIndex = letterToIndex[key];

      if (optionIndex !== undefined) {
        if (!disabled && optionIndex < puzzle.options.length && !blockedOptions.includes(optionIndex)) {
          onSelect(optionIndex);
        }
        event.preventDefault();
        return;
      }

      if (key === "h") {
        if (canUseHint) {
          onUseHint();
        }
        event.preventDefault();
        return;
      }

      if (key === "enter") {
        if (canSubmit) {
          onSubmit();
        }
        event.preventDefault();
      }
    },
    [blockedOptions, canSubmit, canUseHint, disabled, onSelect, onSubmit, onUseHint, puzzle.options.length]
  );

  useEffect(() => {
    window.addEventListener("keydown", onKeydown);
    return () => {
      window.removeEventListener("keydown", onKeydown);
    };
  }, [onKeydown]);

  return (
    <section id="puzzle" className="puzzle-card glass reveal" aria-label="Puzzle card">
      <div className="puzzle-head">
        <div>
          <h2 className="section-title">
            <i className="fa-solid fa-chess-knight" aria-hidden="true" />
            {mode === "daily" ? "Verified Daily Board" : mode === "practice" ? "Practice Lab" : "Sprint Stack"}
          </h2>
          <p className="puzzle-meta font-open-condensed">
            <span>
              <i className={categoryIcon[puzzle.category]} aria-hidden="true" /> {puzzle.category}
            </span>
            <span>
              <i className="fa-solid fa-brain" aria-hidden="true" /> Difficulty {puzzle.difficulty}
            </span>
            <span>
              <i className="fa-solid fa-bullseye" aria-hidden="true" /> Attempts {attempts}
            </span>
            <span>
              <i className={`fa-solid ${mode === "daily" ? "fa-calendar-day" : "fa-wand-magic-sparkles"}`} aria-hidden="true" /> {mode}
            </span>
            <span>
              <i className="fa-solid fa-lightbulb" aria-hidden="true" /> {remainingHints} hints left
            </span>
          </p>
        </div>
        <div className="puzzle-head-stat" aria-label={`${headerMetricLabel} ${headerMetricValue}`}>
          <span className="puzzle-head-label font-open-semi-condensed">{headerMetricLabel}</span>
          <strong className="puzzle-head-value">{headerMetricValue}</strong>
        </div>
      </div>

      <div className="puzzle-copy-block">
        <p className="puzzle-kicker font-open-semi-condensed">{puzzle.title}</p>
        <p className="puzzle-prompt font-body-medium">{puzzle.prompt}</p>
      </div>

      <PuzzleVisuals
        puzzle={puzzle}
        deductionBoard={deductionBoard}
        onDeductionToggle={onDeductionToggle}
        disabled={disabled}
      />

      <div className="answer-panel">
        <div className="answer-panel-head">
          <h3>{puzzle.kind === "deduction-grid" ? "Lock the board, then name the owner" : "Choose the missing signal"}</h3>
          {puzzle.kind === "deduction-grid" && !boardComplete ? <span className="answer-lock-chip">Complete the board first</span> : null}
        </div>
        <div className="options-grid" role="radiogroup" aria-label="Puzzle options">
          {puzzle.options.map((option, index) => {
            const checked = selectedOption === index;
            const blocked = blockedOptions.includes(index);

            return (
              <button
                key={`${puzzle.id}-${option}`}
                type="button"
                className={`option-button ${checked ? "selected" : ""} ${blocked ? "blocked" : ""}`}
                onClick={() => onSelect(index)}
                role="radio"
                aria-checked={checked}
                aria-disabled={blocked || disabled}
                disabled={blocked || disabled}
              >
                <span className="option-prefix">{String.fromCharCode(65 + index)}</span>
                <span className="option-copy">
                  <PuzzleOptionVisual puzzle={puzzle} optionIndex={index} />
                  <span>{blocked ? "Removed by hint" : option}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="puzzle-actions">
        <p className="hotkey-note font-open-semi-condensed">
          <i className="fa-regular fa-keyboard" aria-hidden="true" />
          Hotkeys: A-D choose, Enter submit, H hint
        </p>
        <div className="puzzle-action-buttons">
          <button type="button" onClick={onUseHint} className="secondary-btn" disabled={!canUseHint}>
            <i className="fa-solid fa-lightbulb" aria-hidden="true" />
            {hintUsed ? "Hint Used" : `Use Hint (-18, ${remainingHints} left)`}
          </button>
          <button type="button" onClick={onSubmit} className="primary-btn" disabled={!canSubmit}>
            <i className="fa-solid fa-check" aria-hidden="true" />
            Submit Solution
          </button>
        </div>
        <p className="status-text font-open-semi-condensed">{statusText}</p>
      </div>
    </section>
  );
};
