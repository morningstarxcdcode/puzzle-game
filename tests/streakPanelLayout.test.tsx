import { render, screen } from "@testing-library/react";
import { StreakPanel } from "../src/features/streak/StreakPanel";

describe("StreakPanel stable metric layout", () => {
  test("renders separated number/unit without pulse animation class", () => {
    render(<StreakPanel currentStreak={12} bestStreak={45} unlockedAchievements={[]} />);

    const current = screen.getByTestId("current-streak-value");
    const best = screen.getByTestId("best-streak-value");

    expect(current).toHaveTextContent("12");
    expect(best).toHaveTextContent("45");
    expect(current.querySelector(".streak-number")).not.toBeNull();
    expect(best.querySelector(".streak-number")).not.toBeNull();
    expect(current).not.toHaveClass("pulse");
    expect(best).not.toHaveClass("pulse");
  });
});
