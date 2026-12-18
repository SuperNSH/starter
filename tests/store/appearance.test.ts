import { expect, test } from "nsh/test";
import { paletteOf, themeJson } from "../../src/store/appearance";

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255);
  const [r, g, b] = channels.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
}

function contrast(a: string, b: string): number {
  const [bright, dim] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((bright ?? 0) + 0.05) / ((dim ?? 0) + 0.05);
}

test("the_nex_palette_keeps_its_text_readable_on_its_fills", () => {
  const palette = paletteOf("nex");
  if (palette === null) throw new Error("the nex palette is not listed");
  const theme = themeJson(palette);
  const pairs: [string, string][] = [
    ["destructive", "destructive-foreground"],
    ["success", "success-foreground"],
    ["warning", "warning-foreground"],
    ["info", "info-foreground"],
    ["accent", "accent-foreground"],
    ["primary", "primary-foreground"],
    ["sidebar-primary", "sidebar-primary-foreground"],
  ];
  for (const mode of [theme.cssVars.light ?? {}, theme.cssVars.dark ?? {}]) {
    for (const [fill, text] of pairs) {
      const fillHex = String(mode[fill]);
      const textHex = String(mode[text]);
      expect(fillHex).toMatch(/^#[0-9a-fA-F]{6}$/);
      expect(textHex).toMatch(/^#[0-9a-fA-F]{6}$/);
      expect(contrast(fillHex, textHex)).toBeGreaterThanOrEqual(4.5);
    }
  }
});
