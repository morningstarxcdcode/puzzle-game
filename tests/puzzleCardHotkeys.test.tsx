import { fireEvent, render } from "@testing-library/react";
import { PuzzleCard } from "../src/features/puzzle/PuzzleCard";
import type { GeneratedPuzzle } from "../src/features/puzzle/types";

const sampleGlyph = {
  shape: "square",
  color: "primary",
  rotation: 0,
  filled: true
} as const;

const samplePuzzle: GeneratedPuzzle = {
  id: "sample",
  seed: "seed",
  mode: "daily",
  kind: "signal-pattern",
  title: "Signal Pattern",
  prompt: "What comes next?",
  options: ["One", "Two", "Three", "Four"],
  answerIndex: 2,
  explanation: "Sample explanation",
  difficulty: 2,
  category: "pattern",
  visual: {
    kind: "signal-pattern",
    cells: [sampleGlyph, sampleGlyph, sampleGlyph, sampleGlyph, sampleGlyph, sampleGlyph, sampleGlyph, sampleGlyph, null],
    optionGlyphs: [sampleGlyph, sampleGlyph, sampleGlyph, sampleGlyph]
  }
};

describe("PuzzleCard hotkeys", () => {
  test("maps A-D to option selection and skips blocked options", () => {
    const onSelect = jest.fn();
    render(
      <PuzzleCard
        puzzle={samplePuzzle}
        mode="daily"
        selectedOption={null}
        blockedOptions={[1]}
        attempts={0}
        hintUsed={false}
        onSelect={onSelect}
        onSubmit={jest.fn()}
        onUseHint={jest.fn()}
        disabled={false}
        statusText="Pick one"
        remainingHints={3}
      />
    );

    fireEvent.keyDown(window, { key: "b" });
    expect(onSelect).not.toHaveBeenCalled();

    fireEvent.keyDown(window, { key: "c" });
    expect(onSelect).toHaveBeenCalledWith(2);
  });

  test("uses Enter to submit only when allowed", () => {
    const onSubmit = jest.fn();
    const { rerender } = render(
      <PuzzleCard
        puzzle={samplePuzzle}
        mode="daily"
        selectedOption={1}
        blockedOptions={[]}
        attempts={0}
        hintUsed={false}
        onSelect={jest.fn()}
        onSubmit={onSubmit}
        onUseHint={jest.fn()}
        disabled={false}
        statusText="Ready"
        remainingHints={3}
      />
    );

    fireEvent.keyDown(window, { key: "Enter" });
    expect(onSubmit).toHaveBeenCalledTimes(1);

    rerender(
      <PuzzleCard
        puzzle={samplePuzzle}
        mode="daily"
        selectedOption={1}
        blockedOptions={[]}
        attempts={0}
        hintUsed={false}
        onSelect={jest.fn()}
        onSubmit={onSubmit}
        onUseHint={jest.fn()}
        disabled={true}
        statusText="Ready"
        remainingHints={3}
      />
    );

    fireEvent.keyDown(window, { key: "Enter" });
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  test("uses H for hint only when hint is available", () => {
    const onUseHint = jest.fn();
    const { rerender } = render(
      <PuzzleCard
        puzzle={samplePuzzle}
        mode="daily"
        selectedOption={null}
        blockedOptions={[]}
        attempts={0}
        hintUsed={false}
        onSelect={jest.fn()}
        onSubmit={jest.fn()}
        onUseHint={onUseHint}
        disabled={false}
        statusText="Ready"
        remainingHints={3}
      />
    );

    fireEvent.keyDown(window, { key: "h" });
    expect(onUseHint).toHaveBeenCalledTimes(1);

    rerender(
      <PuzzleCard
        puzzle={samplePuzzle}
        mode="daily"
        selectedOption={null}
        blockedOptions={[]}
        attempts={0}
        hintUsed={true}
        onSelect={jest.fn()}
        onSubmit={jest.fn()}
        onUseHint={onUseHint}
        disabled={false}
        statusText="Ready"
        remainingHints={0}
      />
    );

    fireEvent.keyDown(window, { key: "h" });
    expect(onUseHint).toHaveBeenCalledTimes(1);
  });
});
