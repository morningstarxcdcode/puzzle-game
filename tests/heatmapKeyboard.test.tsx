import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Heatmap } from "../src/features/heatmap/Heatmap";

describe("Heatmap keyboard navigation", () => {
  test("supports arrow and boundary navigation keys", async () => {
    const user = userEvent.setup();
    render(<Heatmap year={2026} years={[2026]} activities={[]} onYearChange={jest.fn()} />);

    const jan1 = screen.getByRole("button", { name: /Jan 1: Not solved/i });
    jan1.focus();
    expect(jan1).toHaveFocus();

    await user.keyboard("{ArrowRight}");
    const jan8 = screen.getByRole("button", { name: /Jan 8: Not solved/i });
    expect(jan8).toHaveFocus();

    await user.keyboard("{End}");
    const dec31 = screen.getByRole("button", { name: /Dec 31: Not solved/i });
    expect(dec31).toHaveFocus();

    await user.keyboard("{Home}");
    expect(jan1).toHaveFocus();
  });
});
