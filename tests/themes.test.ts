import { describe, expect, it } from "vitest";
import { THEMES } from "@/lib/constants";
import { PALETTES } from "@/lib/themes";

function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0]! + 0.7152 * ch[1]! + 0.0722 * ch[2]!;
}
function contrast(a: string, b: string): number {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1! + 0.05) / (l2! + 0.05);
}

describe("theme contrast (WCAG AA, 4.5:1 for small text)", () => {
  for (const t of THEMES) {
    const p = PALETTES[t];
    it.each([
      ["ink on card", p.ink, p.card],
      ["muted on card (footer, hints)", p.muted, p.card],
      ["accent on card", p.accent, p.card],
      ["button text", p.buttonInk, p.button],
      ["chip text", p.chipInk, p.chip],
      ["ink on page", p.ink, p.page],
    ])(`${t}: %s`, (_label, fg, bg) => {
      expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
    });
  }
});
