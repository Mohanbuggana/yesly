import type { Theme } from "@/lib/constants";

/**
 * Guest-card palettes. Applied as inline styles so no admin stylesheet can
 * bleed into the card. Every text/background pair is checked ≥ 4.5:1 in
 * tests/themes.test.ts — `muted` included, which is where it failed before.
 */
export type Palette = {
  label: string;
  page: string; // page background behind the card
  card: string;
  ink: string; // body text
  muted: string; // small secondary text
  accent: string; // headings, icons
  button: string; // primary button bg
  buttonInk: string;
  chip: string; // unselected choice bg
  chipInk: string;
  border: string;
  swatch: string;
};

export const PALETTES: Record<Theme, Palette> = {
  marigold: {
    label: "Marigold",
    page: "#fdf3e1",
    card: "#fffaf0",
    ink: "#3b2a12",
    muted: "#6b5330",
    accent: "#a14d00",
    button: "#b45309",
    buttonInk: "#ffffff",
    chip: "#fdecc8",
    chipInk: "#4a3410",
    border: "#f1d9a8",
    swatch: "#f59e0b",
  },
  rose: {
    label: "Rose",
    page: "#fdecef",
    card: "#fff7f8",
    ink: "#3f1a24",
    muted: "#6e3a48",
    accent: "#b0204a",
    button: "#be123c",
    buttonInk: "#ffffff",
    chip: "#fbdbe2",
    chipInk: "#4a1a28",
    border: "#f5c6d1",
    swatch: "#f43f5e",
  },
  indigo: {
    label: "Indigo",
    page: "#e9ebfb",
    card: "#f7f8ff",
    ink: "#1e1b4b",
    muted: "#46437a",
    accent: "#3730a3",
    button: "#4338ca",
    buttonInk: "#ffffff",
    chip: "#dfe2fb",
    chipInk: "#1e1b4b",
    border: "#c9cdf5",
    swatch: "#6366f1",
  },
  emerald: {
    label: "Emerald",
    page: "#e3f5ec",
    card: "#f5fcf8",
    ink: "#0f2e22",
    muted: "#355a4a",
    accent: "#046c4e",
    button: "#047857",
    buttonInk: "#ffffff",
    chip: "#d3efe1",
    chipInk: "#0f2e22",
    border: "#b7e2cc",
    swatch: "#10b981",
  },
  midnight: {
    label: "Midnight",
    page: "#0b1020",
    card: "#141a2e",
    ink: "#eef1fb",
    muted: "#b3bbd6",
    accent: "#f5c76b",
    button: "#f5c76b",
    buttonInk: "#1a1405",
    chip: "#222a44",
    chipInk: "#eef1fb",
    border: "#2c3555",
    swatch: "#1e293b",
  },
  cream: {
    label: "Cream",
    page: "#f6f1e7",
    card: "#fffdf8",
    ink: "#2b2620",
    muted: "#5e554a",
    accent: "#7a5a2f",
    button: "#3f3a33",
    buttonInk: "#fffdf8",
    chip: "#efe8da",
    chipInk: "#2b2620",
    border: "#e4dac6",
    swatch: "#e7dcc4",
  },
};
