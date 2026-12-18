import { expect, test } from "nsh/test";
import { TOKEN_NAMES } from "../../src/store/appearance/model";
import { contrast, formatColor, lift, parseColor } from "../../src/services/color";
import { importFile, parseGhostty, parseItermColors, parseOurJson, type ImportResult } from "../../src/services/themeImport";
import { GHOSTTY, NO_BACKGROUND } from "../fixtures/themes/ghostty";
import { ITERM, ITERM_ANSI_1_HEX, ITERM_BACKGROUND_HEX } from "../fixtures/themes/iterm";
import { OURS } from "../fixtures/themes/ours";

const NAMES: readonly string[] = TOKEN_NAMES;

function themeOf(result: ImportResult) {
  if (!result.ok) throw new Error(`the import was refused: ${result.error.detail ?? result.error.message}`);
  const [theme] = result.themes;
  if (theme === undefined) throw new Error("the import held no theme");
  return theme;
}

test("ghostty_fixture_parses_its_colours", () => {
  const colors = parseGhostty(GHOSTTY);
  expect(formatColor(colors.background)).toBe("#101418");
  expect(formatColor(colors.foreground)).toBe("#d8dee9");
  expect(colors.ansi.length).toBe(16);
});

test("iterm_reals_become_hex_colours", () => {
  const colors = parseItermColors(ITERM);
  expect(formatColor(colors.background)).toBe(ITERM_BACKGROUND_HEX);
  expect(formatColor(colors.ansi[1] ?? colors.background)).toBe(ITERM_ANSI_1_HEX);
});

test("our_json_keeps_name_mode_and_tokens", () => {
  const theme = parseOurJson(OURS);
  expect(theme.name).toBe("Harness Ours");
  expect(theme.mode).toBe("light");
  expect(theme.tokens.primary).toBe("#2255aa");
});

test("a_dark_background_imports_as_dark_mode", () => {
  expect(themeOf(importFile("harness.conf", GHOSTTY, NAMES)).mode).toBe("dark");
});

test("derived_tokens_cover_every_name_and_read_on_their_fills", () => {
  const tokens = themeOf(importFile("harness.conf", GHOSTTY, NAMES)).tokens;
  for (const name of NAMES) {
    expect(parseColor(tokens[name] ?? "") === null).toBe(false);
  }
  for (const [fill, text] of [["primary", "primary-foreground"], ["destructive", "destructive-foreground"], ["success", "success-foreground"]]) {
    const fillColor = parseColor(tokens[fill ?? ""] ?? "");
    const textColor = parseColor(tokens[text ?? ""] ?? "");
    if (fillColor === null || textColor === null) throw new Error(`no colour for ${fill}`);
    expect(contrast(textColor, fillColor) >= 4.5).toBe(true);
  }
});

test("a_file_without_a_background_is_refused", () => {
  const result = importFile("bad.conf", NO_BACKGROUND, NAMES);
  expect(result.ok).toBe(false);
  if (result.ok) throw new Error("the import should be refused");
  expect(result.error.code).toBe("theme.import");
});

test("lift_reaches_the_contrast_target", () => {
  const fg = parseColor("#4a4f5c");
  const bg = parseColor("#101418");
  if (fg === null || bg === null) throw new Error("bad fixture colours");
  expect(contrast(lift(fg, bg, 4.5), bg) >= 4.5).toBe(true);
});
