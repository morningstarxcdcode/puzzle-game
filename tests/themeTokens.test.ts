import { BRAND_COLORS, BRAND_COLOR_VALUES } from "../src/lib/theme";

describe("brand tokens", () => {
  test("keeps all official Bluestock colors", () => {
    const expected = [
      "#222222",
      "#414BEA",
      "#D9E2FF",
      "#F05537",
      "#F6F5F5",
      "#FFFFFF",
      "#7752FE",
      "#190482",
      "#DDF2FD",
      "#C2D9FF",
      "#3D3B40",
      "#525CEB",
      "#BFCFE7",
      "#F8EDFF"
    ];

    expect(Object.keys(BRAND_COLORS)).toHaveLength(14);
    expect(BRAND_COLOR_VALUES).toEqual(expected);
  });
});
