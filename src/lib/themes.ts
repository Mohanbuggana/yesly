import type { Theme } from "@/lib/constants";

/**
 * Guest-card palettes. Applied as inline styles so no admin stylesheet can
 * bleed into the card. Every text/background pair is checked ≥ 4.5:1 in
 * tests/themes.test.ts — `muted` included, which is where it failed before.
 */
export type Effect =
  | "snow"
  | "fireworks"
  | "confetti"
  | "balloons"
  | "petals"
  | "bats"
  | "colors"
  | "flowers"
  | "diyas";

export type Palette = {
  label: string;
  effect?: Effect; // animated layer over the card; festive themes only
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
  },  christmas: {
    label: "Christmas",
    effect: "snow",
    page: "#0a2a1f",
    card: "#0f3a2b",
    ink: "#fdf8f0",
    muted: "#c9d8cf",
    accent: "#f5d08a",
    button: "#c62828",
    buttonInk: "#ffffff",
    chip: "#1d5240",
    chipInk: "#fdf8f0",
    border: "#2a5e4b",
    swatch: "#c62828",
  },
  diwali: {
    label: "Diwali",
    effect: "fireworks",
    page: "#1a0f2e",
    card: "#24163d",
    ink: "#fff6e6",
    muted: "#d9c8e8",
    accent: "#ffb547",
    button: "#ff9f1c",
    buttonInk: "#2a1200",
    chip: "#33224f",
    chipInk: "#fff6e6",
    border: "#3e2c5e",
    swatch: "#ff9f1c",
  },
  holiday: {
    label: "Holiday",
    effect: "confetti",
    page: "#fbf6ea",
    card: "#fffdf7",
    ink: "#1f2433",
    muted: "#545a6b",
    accent: "#8a1c2b",
    button: "#8a1c2b",
    buttonInk: "#ffffff",
    chip: "#f3ead6",
    chipInk: "#1f2433",
    border: "#eadfc4",
    swatch: "#d4a017",
  },
  birthday: {
    label: "Birthday",
    effect: "balloons",
    page: "#fff1f7",
    card: "#ffffff",
    ink: "#2d1b3d",
    muted: "#5f4b70",
    accent: "#c0267a",
    button: "#7c3aed",
    buttonInk: "#ffffff",
    chip: "#f6e6ff",
    chipInk: "#2d1b3d",
    border: "#f2d4ea",
    swatch: "#ec4899",
  },
  wedding: {
    label: "Wedding",
    effect: "petals",
    page: "#f8efea",
    card: "#fffcfa",
    ink: "#3a2a26",
    muted: "#6d5750",
    accent: "#9b4a5c",
    button: "#7d3b4b",
    buttonInk: "#ffffff",
    chip: "#f4e4e0",
    chipInk: "#3a2a26",
    border: "#ecd8d2",
    swatch: "#e8b4bc",
  },
  halloween: {
    label: "Halloween",
    effect: "bats",
    page: "#1d1426",
    card: "#241a1f",
    ink: "#f8eee4",
    muted: "#cdbcab",
    accent: "#ff8a1f",
    button: "#ff7a00",
    buttonInk: "#1a0d00",
    chip: "#33261f",
    chipInk: "#f8eee4",
    border: "#3f3028",
    swatch: "#ff7a00",
  },  holi: {
    label: "Holi",
    effect: "colors",
    page: "#fffdf5",
    card: "#ffffff",
    ink: "#1f2937",
    muted: "#4b5563",
    accent: "#be185d",
    button: "#047857",
    buttonInk: "#ffffff",
    chip: "#fef3c7",
    chipInk: "#1f2937",
    border: "#fde68a",
    swatch: "conic-gradient(#ec4899, #facc15, #22c55e, #3b82f6, #a855f7, #ec4899)",
  },
  pooja: {
    label: "Pooja",
    effect: "flowers",
    page: "#4a0d17",
    card: "#5c1220",
    ink: "#fff3dc",
    muted: "#f0cfc0",
    accent: "#ffc94d",
    button: "#ffb020",
    buttonInk: "#2b0a00",
    chip: "#741a2b",
    chipInk: "#fff3dc",
    border: "#7d2535",
    swatch: "#e8590c",
  },
  aarti: {
    label: "Aarti",
    effect: "diyas",
    page: "#1f1208",
    card: "#2a1a0d",
    ink: "#fff4e2",
    muted: "#e0c9a8",
    accent: "#ffc857",
    button: "#f4a51c",
    buttonInk: "#2a1500",
    chip: "#3a2614",
    chipInk: "#fff4e2",
    border: "#4a3220",
    swatch: "#facc15",
  },
};
