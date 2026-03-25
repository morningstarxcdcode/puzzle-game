import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { formatMonthDay } from "../../lib/date";
import { BRAND_COLORS } from "../../lib/theme";
import type { ActivityRecord } from "../sync/types";
import {
  buildHeatmapCells,
  type HeatmapCell,
  getHeatmapTooltip,
  groupHeatmapByWeek,
  heatmapLevelToColor
} from "./heatmapUtils";

type HeatmapProps = {
  year: number;
  years: number[];
  activities: ActivityRecord[];
  onYearChange: (year: number) => void;
};

type HeatmapCellButtonProps = {
  cell: HeatmapCell;
  active: boolean;
  tabIndex: number;
  setCellRef: (node: HTMLButtonElement | null) => void;
  onActivate: (date: string) => void;
  onDeactivate: () => void;
  onKeyNavigate: (event: KeyboardEvent<HTMLButtonElement>, cell: HeatmapCell) => void;
};

const HeatmapCellButton = memo(
  ({ cell, active, tabIndex, setCellRef, onActivate, onDeactivate, onKeyNavigate }: HeatmapCellButtonProps): JSX.Element => {
    const tooltip = getHeatmapTooltip(cell);
    const stateClass = cell.isInYear ? "" : "outside";
    const todayClass = cell.isToday && cell.solved ? "today-solved" : "";
    const shouldReduceMotion = useReducedMotion();

    return (
      <motion.button
        ref={setCellRef}
        key={cell.date}
        type="button"
        className={`heatmap-cell ${active ? "active" : ""} ${stateClass} ${todayClass}`}
        style={{ backgroundColor: heatmapLevelToColor[cell.level] }}
        title={tooltip}
        aria-label={tooltip}
        onMouseEnter={() => onActivate(cell.date)}
        onFocus={() => onActivate(cell.date)}
        onMouseLeave={onDeactivate}
        onBlur={onDeactivate}
        onKeyDown={(event) => onKeyNavigate(event, cell)}
        tabIndex={tabIndex}
        disabled={!cell.isInYear}
        initial={cell.isToday && cell.solved && !shouldReduceMotion ? { opacity: 0.76 } : false}
        animate={
          cell.isToday && cell.solved && !shouldReduceMotion
            ? {
                opacity: [0.8, 1, 0.9, 1]
              }
            : undefined
        }
        transition={
          cell.isToday && cell.solved && !shouldReduceMotion
            ? {
                duration: 1.8,
                repeat: Number.POSITIVE_INFINITY,
                ease: "easeInOut"
              }
            : undefined
        }
      />
    );
  }
);

HeatmapCellButton.displayName = "HeatmapCellButton";

const findNavigableIndex = (cells: HeatmapCell[], startIndex: number, step: number): number | null => {
  let index = startIndex + step;
  while (index >= 0 && index < cells.length) {
    if (cells[index]?.isInYear) {
      return index;
    }
    index += step;
  }
  return null;
};

export const Heatmap = ({ year, years, activities, onYearChange }: HeatmapProps): JSX.Element => {
  const cells = useMemo(() => buildHeatmapCells(year, activities), [year, activities]);
  const columns = useMemo(() => groupHeatmapByWeek(cells), [cells]);
  const inYearIndexes = useMemo(
    () =>
      cells.reduce<number[]>((accumulator, cell, index) => {
        if (cell.isInYear) {
          accumulator.push(index);
        }
        return accumulator;
      }, []),
    [cells]
  );
  const firstInYearIndex = inYearIndexes[0] ?? -1;
  const lastInYearIndex = inYearIndexes[inYearIndexes.length - 1] ?? -1;
  const firstInYearDate = firstInYearIndex >= 0 ? cells[firstInYearIndex]?.date ?? null : null;
  const [activeDate, setActiveDate] = useState<string | null>(firstInYearDate);
  const [shareMessage, setShareMessage] = useState("");
  const cellRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const indexByDate = useMemo(
    () =>
      cells.reduce<Map<string, number>>((accumulator, cell, index) => {
        accumulator.set(cell.date, index);
        return accumulator;
      }, new Map()),
    [cells]
  );

  useEffect(() => {
    if (!firstInYearDate) {
      setActiveDate(null);
      return;
    }
    if (!activeDate || !indexByDate.has(activeDate)) {
      setActiveDate(firstInYearDate);
    }
  }, [activeDate, firstInYearDate, indexByDate]);

  const selectedCell = cells.find((cell) => cell.date === activeDate) ?? null;
  const activateDate = useCallback((date: string): void => setActiveDate(date), []);
  const clearDate = useCallback((): void => setActiveDate(null), []);

  const focusDate = useCallback((date: string): void => {
    setActiveDate(date);
    requestAnimationFrame(() => {
      cellRefs.current.get(date)?.focus();
    });
  }, []);

  const onKeyNavigate = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>, cell: HeatmapCell): void => {
      if (!cell.isInYear) {
        return;
      }

      const currentIndex = indexByDate.get(cell.date);
      if (currentIndex === undefined) {
        return;
      }

      let targetIndex: number | null = null;
      switch (event.key) {
        case "ArrowLeft":
          targetIndex = findNavigableIndex(cells, currentIndex, -7);
          break;
        case "ArrowRight":
          targetIndex = findNavigableIndex(cells, currentIndex, 7);
          break;
        case "ArrowUp":
          targetIndex = findNavigableIndex(cells, currentIndex, -1);
          break;
        case "ArrowDown":
          targetIndex = findNavigableIndex(cells, currentIndex, 1);
          break;
        case "Home":
          targetIndex = firstInYearIndex >= 0 ? firstInYearIndex : null;
          break;
        case "End":
          targetIndex = lastInYearIndex >= 0 ? lastInYearIndex : null;
          break;
        case "PageUp":
          targetIndex = findNavigableIndex(cells, currentIndex, -28);
          break;
        case "PageDown":
          targetIndex = findNavigableIndex(cells, currentIndex, 28);
          break;
        default:
          return;
      }

      if (targetIndex === null) {
        return;
      }

      const targetDate = cells[targetIndex]?.date;
      if (!targetDate) {
        return;
      }

      event.preventDefault();
      focusDate(targetDate);
    },
    [cells, firstInYearIndex, focusDate, indexByDate, lastInYearIndex]
  );

  const shareHeatmapImage = useCallback(async (): Promise<void> => {
    try {
      const size = 10;
      const gap = 2;
      const padding = 22;
      const width = padding * 2 + columns.length * (size + gap) + 1;
      const height = padding * 2 + 7 * (size + gap) + 30;
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");

      if (!context) {
        setShareMessage("Image export unavailable.");
        return;
      }

      context.fillStyle = BRAND_COLORS.white;
      context.fillRect(0, 0, width, height);
      context.fillStyle = BRAND_COLORS.deepIndigo;
      context.font = "600 12px Poppins";
      context.fillText(`Daily Heatmap ${year}`, padding, 14);

      for (let x = 0; x < columns.length; x += 1) {
        const column = columns[x] ?? [];
        for (let y = 0; y < column.length; y += 1) {
          const cell = column[y];
          context.fillStyle = cell.isInYear ? heatmapLevelToColor[cell.level] : BRAND_COLORS.mist;
          context.fillRect(padding + x * (size + gap), padding + y * (size + gap), size, size);
        }
      }

      const fallbackText = `Daily Puzzle Logic Game Heatmap ${year}`;
      const canCopyImage = "ClipboardItem" in window && Boolean(navigator.clipboard?.write);

      if (canCopyImage) {
        const blob = await new Promise<Blob | null>((resolve) => {
          canvas.toBlob(resolve, "image/png");
        });
        if (blob) {
          const item = new ClipboardItem({ "image/png": blob });
          await navigator.clipboard.write([item]);
          setShareMessage("Heatmap image copied.");
          return;
        }
      }

      await navigator.clipboard.writeText(fallbackText);
      setShareMessage("Heatmap summary copied.");
    } catch {
      setShareMessage("Clipboard access unavailable.");
    }
  }, [columns, year]);

  return (
    <section id="heatmap" className="heatmap-card glass reveal" aria-label="Contribution heatmap">
      <div className="heatmap-header">
        <h2 className="section-title">
          <i className="bi bi-calendar3-week-fill" aria-hidden="true" />
          Activity Heatmap
        </h2>
        <div className="heatmap-controls">
          <label htmlFor="year-select">
            <i className="fa-solid fa-calendar-days" aria-hidden="true" />
            Year
          </label>
          <select
            id="year-select"
            value={year}
            onChange={(event) => {
              onYearChange(Number(event.target.value));
            }}
          >
            {years.map((candidateYear) => (
              <option key={candidateYear} value={candidateYear}>
                {candidateYear}
              </option>
            ))}
          </select>
          <button type="button" className="secondary-btn heatmap-share-btn" onClick={() => void shareHeatmapImage()}>
            <i className="fa-solid fa-image" aria-hidden="true" />
            Share
          </button>
        </div>
      </div>

      <p className="heatmap-subtitle">Offline-first yearly activity map with score and difficulty intensity.</p>
      <p className="heatmap-help font-open-semi-condensed">
        Keyboard: Arrow keys navigate days and weeks. Home/End jump to first/last day. Page Up/Down jumps four weeks.
      </p>

      <div className="heatmap-grid" aria-label="Heatmap grid">
        {columns.map((column, columnIndex) => (
          <div className="heatmap-column" key={`week-${columnIndex}`}>
            {column.map((cell) => {
              const isActive = cell.date === activeDate || (activeDate === null && cell.date === firstInYearDate);
              return (
              <HeatmapCellButton
                key={cell.date}
                cell={cell}
                active={isActive}
                tabIndex={cell.isInYear && isActive ? 0 : -1}
                setCellRef={(node) => {
                  if (node) {
                    cellRefs.current.set(cell.date, node);
                  } else {
                    cellRefs.current.delete(cell.date);
                  }
                }}
                onActivate={activateDate}
                onDeactivate={clearDate}
                onKeyNavigate={onKeyNavigate}
              />
              );
            })}
          </div>
        ))}
      </div>

      <div className="heatmap-legend" aria-label="Heatmap legend">
        <i className="fa-solid fa-chart-simple" aria-hidden="true" />
        <span>Less</span>
        {[0, 1, 2, 3, 4].map((level) => (
          <span
            key={level}
            className="legend-dot"
            style={{ backgroundColor: heatmapLevelToColor[level as 0 | 1 | 2 | 3 | 4] }}
          />
        ))}
        <span>More</span>
        <span className="legend-range">{formatMonthDay(`${year}-01-01`)} to {formatMonthDay(`${year}-12-31`)}</span>
      </div>

      {selectedCell ? (
        <div className="heatmap-tooltip" role="status">
          <strong>
            <i className="bi bi-calendar-date-fill" aria-hidden="true" />
            {formatMonthDay(selectedCell.date)}
          </strong>
          <span>
            <i className="fa-solid fa-bolt" aria-hidden="true" />
            {selectedCell.solved ? `Score ${selectedCell.score}` : "No completion"}
          </span>
          <span>
            <i className="fa-regular fa-clock" aria-hidden="true" />
            {selectedCell.solved ? `${selectedCell.timeTaken}s` : "-"}
          </span>
          <span>
            <i className="fa-solid fa-layer-group" aria-hidden="true" />
            {selectedCell.solved ? `Difficulty ${selectedCell.difficulty}` : "-"}
          </span>
        </div>
      ) : null}
      {shareMessage ? <p className="share-note">{shareMessage}</p> : null}
    </section>
  );
};
