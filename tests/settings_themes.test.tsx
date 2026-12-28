import { expect, open, test, type App, type OpenOptions } from "nsh/test";

const CONFIG = "app.config";
const THEMES = "app.themes.v1";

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

async function openThemes(options: OpenOptions = {}): Promise<App> {
  const opened = await openSettings(options);
  await opened.press("id:settings-themes-open");
  await opened.waitFor("id:settings_themes-dark");
  return opened;
}

function themesOf(opened: App): string {
  return opened.storage()[THEMES] ?? "";
}

test("the_themes_screen_lists_each_mode_and_marks_the_active_theme", async () => {
  const opened = await openThemes();
  await opened.waitFor("id:settings_themes-light >> id:settings_themes-row-default");
  await opened.waitFor("id:settings_themes-light >> text:/Active/");
  await opened.waitFor("id:settings_themes-dark >> id:settings_themes-row-gruvbox");
});

test("a_built_in_theme_is_chosen_for_its_mode", async () => {
  const opened = await openThemes();
  await opened.press("id:settings_themes-dark >> id:settings_themes-row-gruvbox >> role:button[Gruvbox]");
  await opened.waitUntil(() => stored(opened).includes('"dark_theme":"gruvbox"'), { timeout: 5000 });
});

test("a_hovered_theme_previews_and_the_preview_ends_when_the_mouse_leaves", async () => {
  const opened = await openThemes();
  const before = opened.viewStyle("id:shell-root")?.backgroundColor;
  await opened.hover("id:settings_themes-dark >> id:settings_themes-row-gruvbox");
  await opened.waitUntil(() => opened.viewStyle("id:shell-root")?.backgroundColor !== before, { timeout: 5000 });
  await opened.hover("id:settings-scroll");
  await opened.waitUntil(() => opened.viewStyle("id:shell-root")?.backgroundColor === before, { timeout: 5000 });
});

test("a_new_light_theme_is_named_saved_and_listed", async () => {
  const opened = await openThemes();
  await opened.press("id:settings_themes-new-light");
  await opened.waitFor("id:settings_theme-name");
  await opened.type("id:settings_theme-name", "Dusk");
  await opened.press("id:settings_theme-save");
  await opened.waitFor("id:settings_themes-light >> text:/Dusk/");
  expect(themesOf(opened)).toContain("Dusk");
});

test("back_in_the_web_settings_dialog_goes_back_one_page_before_closing_it", async () => {
  const opened = await open("..", { platform: "web", width: 1280, height: 800, clock: {} });
  await opened.press("id:page-settings");
  await opened.waitFor("id:settings-themes-open");
  await opened.press("id:settings-themes-open");
  await opened.waitFor("id:settings_themes-light");
  await opened.press("id:settings_themes-new-light");
  await opened.waitFor("id:settings_theme-name");
  await opened.back();
  await opened.waitFor("id:settings_theme-name", { state: "gone" });
  await opened.waitFor("id:settings_themes-light");
  await opened.back();
  await opened.waitFor("id:settings_themes-light", { state: "gone" });
  await opened.waitFor("id:settings-themes-open");
  await opened.back();
  await opened.waitFor("id:settings-modal", { state: "gone" });
});

test("a_built_in_theme_is_duplicated_and_saved", async () => {
  const opened = await openThemes();
  await opened.press("id:settings_themes-dark >> id:settings_themes-duplicate-gruvbox");
  await opened.waitFor("id:settings_theme-name");
  await opened.press("id:settings_theme-save");
  await opened.waitFor("id:settings_themes-dark >> text:/copy/i");
  expect(themesOf(opened)).toContain("copy");
});

test("an_imported_theme_is_added_to_the_themes", async () => {
  const opened = await openThemes();
  const text = "background = #101010\nforeground = #eeeeee\npalette = 0=#000000\npalette = 1=#0b0b0b\npalette = 2=#161616\npalette = 3=#212121\npalette = 4=#2c2c2c\npalette = 5=#373737\npalette = 6=#424242\npalette = 7=#4d4d4d\npalette = 8=#585858\npalette = 9=#636363\npalette = 10=#6e6e6e\npalette = 11=#797979\npalette = 12=#848484\npalette = 13=#8f8f8f\npalette = 14=#9a9a9a\npalette = 15=#a5a5a5\n";
  opened.onPick(() => [{ name: "dusk.conf", type: "text/plain", data: Uint8Array.from(text, (c) => c.charCodeAt(0)) }]);
  await opened.press("id:settings_themes-import");
  await opened.waitFor("text:/Imported 1/");
});

test("a_custom_theme_is_deleted_after_confirming", async () => {
  const opened = await openThemes();
  await opened.press("id:settings_themes-new-light");
  await opened.waitFor("id:settings_theme-name");
  await opened.type("id:settings_theme-name", "Doomed");
  await opened.press("id:settings_theme-save");
  await opened.waitFor("id:settings_themes-light >> text:/Doomed/");
  opened.onDialog((dialog) => (dialog.buttons.includes("Delete theme") ? "Delete theme" : null));
  const id = JSON.parse(themesOf(opened) || "[]")[0]?.id ?? "";
  await opened.press(`id:settings_themes-delete-${id}`);
  await opened.waitUntil(() => !themesOf(opened).includes("Doomed"), { timeout: 5000 });
});
