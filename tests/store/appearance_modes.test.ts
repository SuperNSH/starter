import { expect, test } from "nsh/test";
import { modes, PALETTES } from "../../src/store/appearance/presets";
import { openHarness, row, stored, waitRow } from "./read";

function listsOf(text: string): { light: string[]; dark: string[] } {
  const [light = "", dark = ""] = text.split("|");
  return {
    light: light.replace("light:", "").split(",").filter((key) => key !== ""),
    dark: dark.replace("dark:", "").split(",").filter((key) => key !== ""),
  };
}

test("the_scheme_choice_drives_the_effective_mode", async () => {
  const app = await openHarness({});
  await app.press("id:b-scheme-dark");
  await waitRow(app, "modes", /^dark\|dark\|/);
  await app.press("id:b-scheme-auto");
  await waitRow(app, "modes", /^auto\|/);
});

test("a_preset_with_one_mode_is_listed_under_that_mode_only", async () => {
  const app = await openHarness({});
  const lists = listsOf(row(app, "themes"));
  for (const palette of PALETTES) {
    const [light, dark] = modes(palette);
    expect(lists.light.includes(palette.key)).toBe(light);
    expect(lists.dark.includes(palette.key)).toBe(dark);
  }
});

test("setting_a_theme_for_one_mode_leaves_the_other", async () => {
  const app = await openHarness({});
  await app.press("id:b-theme-light-gruvbox");
  await waitRow(app, "modes", /\|gruvbox\|default\|/);
});

test("a_preview_applies_without_saving", async () => {
  const app = await openHarness({});
  const before = stored(app, "app.config");
  await app.press("id:b-preview-nex");
  await app.waitUntil(() => row(app, "modes").split("|")[8] === "nex", { timeout: 5000 });
  expect(stored(app, "app.config")).toBe(before);
  await app.press("id:b-preview-clear");
  await app.waitUntil(() => row(app, "modes").split("|")[8] === "default", { timeout: 5000 });
});

test("tint_pane_sidebar_and_motion_persist", async () => {
  const app = await openHarness({});
  await app.press("id:b-tint-off");
  await app.press("id:b-pane-compact");
  await app.press("id:b-side-right");
  await app.press("id:b-anim-off");
  await waitRow(app, "modes", /\|false\|compact\|right\|off\|/);
  expect(row(app, "modes").endsWith("|0")).toBe(true);
  expect(stored(app, "app.config")).toContain('"pane_style":"compact"');
});

test("undo_restores_the_previous_scheme", async () => {
  const app = await openHarness({});
  await app.press("id:b-scheme-dark");
  await waitRow(app, "modes", /^dark\|/);
  await app.press("id:b-undo");
  await waitRow(app, "modes", /^auto\|/);
});
