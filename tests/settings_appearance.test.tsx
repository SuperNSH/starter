import { expect, open, test, type App, type OpenOptions } from "nsh/test";
import { pressClear } from "./clear";

const CONFIG = "app.config";
const THEMES = "app.themes.v1";

async function choose(app: App, select: string, title: string): Promise<void> {
  await pressClear(app, "id:settings-scroll", select);
  await app.chooseMenuItem(title);
}

function app(options: OpenOptions = {}): Promise<App> {
  return open("./settings_app.tsx", {
    clock: { time: 0 },
    host: { params: { support: "notConfigured", current: "1.0.0" } },
    platform: "macos",
    ...options,
  });
}

async function openSettings(options: OpenOptions = {}): Promise<App> {
  const opened = await app(options);
  await opened.waitFor("id:page-settings");
  await opened.press("id:page-settings");
  await opened.waitFor("id:settings-appearance");
  return opened;
}

async function reopenSettings(storage: Record<string, string>): Promise<App> {
  const opened = await app({ storage });
  await opened.waitFor("id:settings-appearance");
  return opened;
}

function stored(opened: App): string {
  return opened.storage()[CONFIG] ?? "";
}

test("the_color_scheme_is_chosen_saved_and_restored", async () => {
  const first = await openSettings();
  await first.press("id:settings-scheme-dark");
  await first.waitUntil(() => stored(first).includes('"color_scheme":"dark"'), { timeout: 5000 });
  await first.waitFor("text:The app is dark.");
  const storage = first.storage();
  await first.dispose();

  const second = await reopenSettings(storage);
  await second.waitFor("text:The app is dark.");
  await pressClear(second, "id:settings-scroll", "id:settings-scheme-auto");
  await second.waitUntil(() => stored(second).includes('"color_scheme":"auto"'), { timeout: 5000 });
});

test("the_tint_pane_and_animation_choices_are_saved", async () => {
  const opened = await openSettings();
  await opened.press("id:settings-style-glass");
  await opened.waitUntil(() => stored(opened).includes('"interface_style":"glass"'), { timeout: 5000 });
  await opened.press("id:settings-tint");
  await opened.waitUntil(() => stored(opened).includes('"tint_with_theme":false'), { timeout: 5000 });
  await opened.press("id:settings-pane-compact");
  await opened.waitUntil(() => stored(opened).includes('"pane_style":"compact"'), { timeout: 5000 });
  await opened.press("id:settings-animation-off");
  await opened.waitUntil(() => stored(opened).includes('"animation_style":"off"'), { timeout: 5000 });
});

test("the_sidebar_side_is_chosen_and_saved", async () => {
  const opened = await openSettings();
  await opened.press("id:settings-sidebar-right");
  await opened.waitUntil(() => stored(opened).includes('"sidebar_side":"right"'), { timeout: 5000 });
});

test("a_theme_is_chosen_for_each_mode", async () => {
  const opened = await openSettings();
  await choose(opened, "id:settings-dark-theme >> role:combobox[Dark theme]", "Gruvbox");
  await opened.waitUntil(() => stored(opened).includes('"dark_theme":"gruvbox"'), { timeout: 5000 });
  await choose(opened, "id:settings-light-theme >> role:combobox[Light theme]", "Flexoki");
  await opened.waitUntil(() => stored(opened).includes('"light_theme":"flexoki"'), { timeout: 5000 });
});

test("manage_themes_opens_the_themes_screen", async () => {
  const opened = await openSettings();
  await opened.press("id:settings-themes-open");
  await opened.waitFor("id:settings_themes-light");
  await opened.waitFor("id:settings_themes-dark");
});

for (const [width, rows] of [[360, 2], [402, 1], [411, 1]] as const) {
  test(`the_four_interface_styles_fill_${rows}_even_rows_at_${width}`, async () => {
    const opened = await openSettings({ platform: "android", width, height: 800 });
    const boxes = ["glass", "classic", "transparent", "solid"].map((style) => opened.layout(`id:settings-style-${style}`));
    const tops = boxes.map((box) => box?.y ?? -1);
    expect(new Set(tops).size).toBe(rows);
    expect(tops.filter((top) => top === tops[0]).length).toBe(4 / rows);
    for (const box of boxes) expect((box?.x ?? 0) + (box?.width ?? width)).toBeLessThan(width - 24);
  });
}
