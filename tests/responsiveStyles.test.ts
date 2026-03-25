import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (relativePath: string): string => {
  return readFileSync(join(process.cwd(), relativePath), "utf8");
};

describe("responsive style guards", () => {
  test("keeps mobile fixed nav and sticky puzzle action rules", () => {
    const css = read("src/styles/app.css");

    expect(css).toContain("@media (max-width: 620px)");
    expect(css).toMatch(/\.top-nav\s*\{[\s\S]*position:\s*fixed;/);
    expect(css).toMatch(/\.puzzle-actions\s*\{[\s\S]*position:\s*sticky;/);
    expect(css).toContain("bottom: calc(4.8rem + env(safe-area-inset-bottom));");
  });

  test("keeps single-column page hero collapse and mobile leaderboard swap rules", () => {
    const css = read("src/styles/app.css");

    expect(css).toMatch(/\.support-grid,\s*\.page-split-hero\s*\{[\s\S]*grid-template-columns:\s*1fr;/);
    expect(css).toContain(".leaderboard-mobile-list");
    expect(css).toMatch(/\.leaderboard-table-wrap\s*\{[\s\S]*display:\s*none;/);
    expect(css).toMatch(/\.leaderboard-mobile-list\s*\{[\s\S]*display:\s*grid;/);
  });

  test("keeps compact phone deduction grid sizing and mobile status stacking", () => {
    const css = read("src/styles/app.css");

    expect(css).toContain("min-width: 304px;");
    expect(css).toContain("grid-template-columns: minmax(70px, 1fr) repeat(4, minmax(0, 1fr));");
    expect(css).toMatch(/\.header-account-pill\s*\{[\s\S]*grid-column:\s*1 \/ -1;/);
    expect(css).toMatch(/\.status-group\s*\{[\s\S]*grid-template-columns:\s*1fr;/);
  });

  test("keeps streak value tabular numeric stabilization", () => {
    const css = read("src/styles/app.css");

    expect(css).toContain("font-variant-numeric: tabular-nums;");
    expect(css).toContain('font-feature-settings: "tnum";');
    expect(css).toContain("contain: layout;");
    expect(css).toContain(".streak-metrics h3 i");
    expect(css).toContain(".streak-number");
  });

  test("keeps smallest-phone single-column action and result rules", () => {
    const css = read("src/styles/app.css");

    expect(css).toContain("@media (max-width: 360px)");
    expect(css).toMatch(/\.mode-switch\s*\{[\s\S]*grid-template-columns:\s*1fr;/);
    expect(css).toMatch(/\.daily-goals\s+\.goal-chip,\s*\.hero-banner-row\s+\.goal-chip,\s*\.hero-side-chip-row\s+\.goal-chip\s*\{[\s\S]*flex:\s*1 1 100%;/);
    expect(css).toMatch(/\.completion-band\s*\{[\s\S]*grid-template-columns:\s*1fr;/);
  });
});
