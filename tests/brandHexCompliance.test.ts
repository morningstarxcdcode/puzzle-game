import { readFileSync } from "node:fs";
import { join } from "node:path";
import { BRAND_COLOR_VALUES } from "../src/lib/theme";

const SOURCE_FILES = [
  "src/styles/app.css",
  "src/styles/global.css",
  "src/styles/tokens.css",
  "src/features/heatmap/heatmapUtils.ts",
  "src/lib/theme.ts"
];

const HEX_PATTERN = /#[0-9a-fA-F]{6}/g;
const allowed = new Set(BRAND_COLOR_VALUES.map((hex) => hex.toUpperCase()));

describe("brand hex compliance", () => {
  test("uses only approved brand hex colors", () => {
    for (const relativeFile of SOURCE_FILES) {
      const absolutePath = join(process.cwd(), relativeFile);
      const content = readFileSync(absolutePath, "utf8");
      const matches = content.match(HEX_PATTERN) ?? [];

      for (const color of matches) {
        expect(allowed.has(color.toUpperCase())).toBe(true);
      }
    }
  });
});
