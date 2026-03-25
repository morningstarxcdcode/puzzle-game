export const BRAND_COLORS = {
  ink: "#222222",
  primary: "#414BEA",
  tintBlue: "#D9E2FF",
  accentOrange: "#F05537",
  mist: "#F6F5F5",
  white: "#FFFFFF",
  violet: "#7752FE",
  deepIndigo: "#190482",
  frost: "#DDF2FD",
  powder: "#C2D9FF",
  slate: "#3D3B40",
  cobalt: "#525CEB",
  steel: "#BFCFE7",
  lilac: "#F8EDFF"
} as const;

export const BRAND_COLOR_VALUES = Object.values(BRAND_COLORS);

export type BrandColorName = keyof typeof BRAND_COLORS;

export type ThemeTokens = {
  color: typeof BRAND_COLORS;
  font: {
    heading: string;
    body: string;
    bodyCondensed: string;
    bodySemiCondensed: string;
  };
  radius: {
    sm: string;
    md: string;
    lg: string;
    xl: string;
  };
};

export const APP_THEME: ThemeTokens = {
  color: BRAND_COLORS,
  font: {
    heading: "Poppins, sans-serif",
    body: "Open Sans, sans-serif",
    bodyCondensed: "Open Sans Condensed, Open Sans, sans-serif",
    bodySemiCondensed: "Open Sans SemiCondensed, Open Sans, sans-serif"
  },
  radius: {
    sm: "0.5rem",
    md: "0.8rem",
    lg: "1.2rem",
    xl: "1.8rem"
  }
};
