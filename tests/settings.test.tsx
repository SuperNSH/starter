import { expect, open, test, type App, type OpenOptions } from "nsh/test";
import { CONFIGURED, FakeUpdater, NOT_CONFIGURED } from "../src/services/updater";
import { CHECKED_KEY } from "../src/store/update";
import { chooseFromSystemMenu, systemMenu } from "./system_menu";

const CONFIG = "app.config";

const CONFIGURED_HOST = { host: { params: { support: "configured", current: "1.0.0" } } };

let current = new FakeUpdater();
let downloads = { index: 0, received: 0 };

function progressPoll() {
  const state = current.now();
  const total = state.chunks.reduce((sum, size) => sum + size, 0);
  if (state.downloadError !== null) return { received: downloads.received, total, done: false, error: state.downloadError };
  const poll = { received: downloads.received, total, done: downloads.index >= state.chunks.length, error: null };
  if (downloads.index < state.chunks.length) {
    downloads.received += state.chunks[downloads.index];
    downloads.index += 1;
  }
  return poll;
}

function hostCall(name: string, data: unknown): unknown {
  if (name !== "updater") return undefined;
  switch ((data as { method: string }).method) {
    case "check":
      return current.check();
    case "download":
      downloads = { index: 0, received: 0 };
      return null;
    case "progress":
      return progressPoll();
    case "install":
      return current.installAndRestart();
    default:
      return undefined;
  }
}

function app(options: OpenOptions = {}): Promise<App> {
  return open("./settings_app.tsx", {
    clock: { time: 0 },
    host: { params: { support: "notConfigured", current: "1.0.0" } },
    modules: { nsh: { "host.call": hostCall } },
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

async function reopenSettings(storage: Record<string, string>, options: OpenOptions = {}): Promise<App> {
  const opened = await app({ storage, ...options });
  await opened.waitFor("id:settings-appearance");
  return opened;
}

function stored(opened: App): string {
  return opened.storage()[CONFIG] ?? "";
}

test("the_name_saves_and_the_language_switches", async () => {
  const first = await openSettings();
  await first.type("id:settings-name", "Ada");
  await first.press("role:button[Save]");
  await first.waitFor("text:Saved");
  expect(stored(first)).toContain('"display_name":"Ada"');

  await first.nativeEvent("id:settings-language", "change", { index: 1 });
  await first.waitFor("text:语言");
  expect(stored(first)).toContain('"locale":"zh-CN"');
  const storage = first.storage();
  await first.dispose();

  const second = await reopenSettings(storage);
  await second.waitFor("text:语言");
  await second.nativeEvent("id:settings-language", "change", { index: 0 });
  await second.waitFor("text:Language");
  expect(stored(second)).toContain('"locale":"en"');
});

test("the_appearance_survives_a_relaunch", async () => {
  const first = await openSettings();
  await first.press("id:settings-scheme-dark");
  await first.waitFor("text:/^(The app is dark.|当前为深色。)$/");
  expect(stored(first)).toContain('"theme":"dark"');
  const storage = first.storage();
  await first.dispose();

  const second = await reopenSettings(storage);
  await second.waitFor("text:/^(The app is dark.|当前为深色。)$/");
});

test("a_palette_is_picked_saved_and_restored", async () => {
  const first = await openSettings();
  await chooseFromSystemMenu(first, "Palette", "Gruvbox");
  await first.waitUntil(() => stored(first).includes('"palette":"gruvbox"'), { timeout: 5000 });
  const storage = first.storage();
  await first.dispose();

  const second = await reopenSettings(storage);
  await second.waitUntil(() => systemMenu(second, "Palette").label === "Palette, Gruvbox", { timeout: 5000 });
});

test("the_nex_palette_is_picked_and_becomes_the_ground", async () => {
  const opened = await openSettings();
  const before = opened.viewStyle("id:shell-root")?.backgroundColor;
  await chooseFromSystemMenu(opened, "Palette", "Nex");
  await opened.waitUntil(() => stored(opened).includes('"palette":"nex"'), { timeout: 5000 });
  await opened.waitUntil(() => opened.viewStyle("id:shell-root")?.backgroundColor !== before, { timeout: 5000 });
  await opened.waitUntil(() => systemMenu(opened, "Palette").label === "Palette, Nex", { timeout: 5000 });
});

test("the_interface_style_is_chosen_saved_and_restored", async () => {
  const first = await openSettings();
  await first.press("id:settings-interface-style >> role:radio[Glass]");
  await first.waitUntil(() => stored(first).includes('"interface_style":"glass"'), { timeout: 5000 });
  const storage = first.storage();
  await first.dispose();

  const second = await reopenSettings(storage);
  await second.waitFor("id:settings-interface-style");
  await second.waitUntil(
    () => second.accessibility("id:settings-interface-style >> role:radio[Glass]")?.checked === "true",
    { timeout: 5000 },
  );
  await second.press("id:settings-interface-style >> role:radio[Classic]");
  await second.waitUntil(() => stored(second).includes('"interface_style":"classic"'), { timeout: 5000 });
});

test("the_interface_style_undoes_and_redoes", async () => {
  const opened = await openSettings();
  await opened.press("id:settings-interface-style >> role:radio[Classic]");
  await opened.waitUntil(() => stored(opened).includes('"interface_style":"classic"'), { timeout: 5000 });
  await opened.press("id:settings-interface-style >> role:radio[Glass]");
  await opened.waitUntil(() => stored(opened).includes('"interface_style":"glass"'), { timeout: 5000 });
  await opened.keyboard.press("mod+z");
  await opened.waitUntil(() => stored(opened).includes('"interface_style":"classic"'), { timeout: 5000 });
  await opened.keyboard.press("mod+shift+z");
  await opened.waitUntil(() => stored(opened).includes('"interface_style":"glass"'), { timeout: 5000 });
  await opened.keyboard.press("mod+z");
  await opened.waitUntil(() => stored(opened).includes('"interface_style":"classic"'), { timeout: 5000 });
});

test("telemetry_consent_starts_off_and_saves_each_choice", async () => {
  const opened = await openSettings();
  await opened.waitFor("text:/^(Nothing is recorded|什么都不记录)/");
  await opened.nativeEvent("id:settings-telemetry", "change", { index: 1 });
  await opened.waitFor("text:/(kept in memory on this device|只保存在本设备)/");
  expect(stored(opened)).toContain('"telemetry_mode":"local"');
  await opened.nativeEvent("id:settings-telemetry", "change", { index: 2 });
  await opened.waitFor("text:/(also sent, in batches|分批发送)/");
  expect(stored(opened)).toContain('"telemetry_mode":"remote"');
});

test("the_telemetry_question_gets_the_full_card_width_on_a_phone", async () => {
  const opened = await openSettings({ platform: "android", width: 390, height: 760 });
  const question = opened.layout("text:/^What may the app record/");
  const card = opened.layout("id:settings-telemetry");
  expect(question).not.toBeNull();
  expect(card).not.toBeNull();
  expect(question!.width).toBeGreaterThan(250);
  expect(question!.y + question!.height).toBeLessThanOrEqual(card!.y);
});

test("the_old_telemetry_switch_migrates_to_local", async () => {
  const v1 = '{"schema_version":1,"display_name":"Bo","theme":"system","telemetry_enabled":true}';
  const opened = await openSettings({ storage: { [CONFIG]: v1 } });
  await opened.waitFor("text:/(kept in memory on this device|只保存在本设备)/");
  const saved = stored(opened);
  expect(saved).toContain('"schema_version":2');
  expect(saved).toContain('"telemetry_mode":"local"');
  expect(saved).not.toContain("telemetry_enabled");
});

test("appearance_and_palette_changes_undo_and_redo", async () => {
  const opened = await openSettings();
  await opened.waitFor("text:/^(The app is light.|当前为浅色。)$/");
  await opened.press("id:settings-scheme-dark");
  await opened.waitFor("text:/^(The app is dark.|当前为深色。)$/");
  await chooseFromSystemMenu(opened, "Palette", "Flexoki");
  await opened.waitUntil(() => stored(opened).includes('"palette":"flexoki"'), { timeout: 5000 });

  await opened.keyboard.press("mod+z");
  await opened.waitUntil(() => stored(opened).includes('"palette":"default"'), { timeout: 5000 });
  await opened.waitFor("text:/^(The app is dark.|当前为深色。)$/");
  await opened.keyboard.press("mod+z");
  await opened.waitFor("text:/^(The app is light.|当前为浅色。)$/");
  await opened.keyboard.press("mod+shift+z");
  await opened.waitFor("text:/^(The app is dark.|当前为深色。)$/");
});

test("the_updates_card_walks_every_phase", async () => {
  const fake = new FakeUpdater();
  current = fake;
  fake.edit((s) => {
    s.support = NOT_CONFIGURED;
  });
  const notConfigured = await openSettings({ host: { params: { support: "notConfigured", current: "1.0.0" } } });
  await notConfigured.waitFor("id:settings-updates-status >> text:Updates not configured");
  expect(notConfigured.count("role:button[Check for updates]")).toBe(0);
  await notConfigured.dispose();

  fake.edit((s) => {
    s.support = CONFIGURED;
    s.current = "1.0.0";
    s.check = { ok: false, detail: "offline" };
  });
  const checked = { [CHECKED_KEY]: "0" };
  const first = await openSettings({ storage: checked, ...CONFIGURED_HOST });
  await first.waitFor("id:settings-updates >> text:Version 1.0.0");
  await first.waitFor("id:settings-updates-status >> text:Not checked yet");
  await first.press("role:button[Check for updates]");
  await first.waitFor("id:settings-updates-status >> text:/The update failed: The check failed/");

  fake.edit((s) => {
    s.check = { ok: true, release: { version: "1.1.0", notes: "Faster sync", size: 1_000_000 } };
    s.chunks = [400_000, 600_000];
    s.stepMs = 100;
  });
  await first.press("role:button[Try again]");
  await first.waitFor("id:settings-updates-status >> text:Version 1.1.0 is available");
  await first.waitFor("id:settings-updates-notes >> text:Faster sync");
  await first.press("role:button[Download and install]");
  await first.waitFor("id:settings-updates-status >> text:Downloading 1.1.0: 0.0 MB / 1.0 MB");
  await first.clock!.runFor(100);
  await first.waitFor("id:settings-updates-status >> text:Downloading 1.1.0: 0.4 MB / 1.0 MB");
  await first.waitFor("id:settings-updates-progress");
  await first.clock!.runFor(100);
  await first.waitFor("id:settings-updates-status >> text:Version 1.1.0 is ready to install");
  await first.press("role:button[Restart to install]");
  await first.waitFor("id:settings-updates-status >> text:Installing…");
  expect(fake.now().installs).toBe(1);
  await first.dispose();

  fake.edit((s) => {
    s.check = { ok: true, release: null };
  });
  const second = await openSettings({ storage: checked, ...CONFIGURED_HOST });
  await second.press("role:button[Check for updates]");
  await second.waitFor("id:settings-updates-status >> text:You're up to date");
});

test("a_configured_feed_is_checked_at_launch_once_a_day", async () => {
  const fake = new FakeUpdater();
  current = fake;
  fake.edit((s) => {
    s.support = CONFIGURED;
    s.current = "1.0.0";
    s.check = { ok: true, release: { version: "1.1.0", notes: null, size: null } };
  });
  const checks = fake.now().checks;
  const first = await openSettings(CONFIGURED_HOST);
  await first.waitFor("id:settings-updates-status >> text:Version 1.1.0 is available");
  expect(fake.now().checks).toBe(checks + 1);
  const storage = first.storage();
  await first.dispose();

  const second = await reopenSettings(storage, CONFIGURED_HOST);
  await second.waitFor("id:settings-updates >> text:Version 1.0.0");
  await second.clock!.runFor(200);
  expect(fake.now().checks).toBe(checks + 1);
});

test("desktop_settings_switches_categories_embeds_themes_and_filters_search", async () => {
  const opened = await openSettings({ platform: "macos", width: 1200, height: 800 });
  await opened.waitFor("id:settings-sidebar");
  await opened.waitFor("id:settings-appearance");
  expect(opened.count("id:settings-name")).toBe(0);

  await opened.press("id:settings-nav-themes");
  await opened.waitFor("id:settings_themes-light");
  await opened.waitFor("id:settings_themes-dark");
  await opened.waitFor("id:settings_themes-import");

  await opened.press("id:settings-nav-general");
  await opened.waitFor("id:settings-name");
  expect(opened.count("id:settings_themes-dark")).toBe(0);

  await opened.type("id:settings-search", "theme");
  await opened.waitFor("id:settings-nav-themes");
  expect(opened.count("id:settings-nav-updates")).toBe(0);

  await opened.type("id:settings-search", "zzzzz");
  await opened.waitFor("id:settings-search-empty");
});

test("settings_sections_sit_in_two_columns_on_a_tablet_and_stack_on_a_phone", async () => {
  const tablet = await openSettings({ platform: "android", width: 1200, height: 800 });
  expect(tablet.count("id:settings-sidebar")).toBe(0);
  const left = tablet.layout("id:settings-left")!;
  const right = tablet.layout("id:settings-right")!;
  expect(right.x).toBeGreaterThanOrEqual(left.x + left.width);
  expect(right.y).toBe(left.y);
  expect(right.x + right.width).toBeGreaterThan(1100);
  await tablet.dispose();

  const phone = await openSettings({ platform: "android", width: 390, height: 760 });
  const top = phone.layout("id:settings-left")!;
  const below = phone.layout("id:settings-right")!;
  expect(below.x).toBe(top.x);
  expect(below.y).toBeGreaterThanOrEqual(top.y + top.height);
});

test("the_name_and_save_share_a_row", async () => {
  const opened = await openSettings({ platform: "android", width: 1200, height: 800 });
  const field = opened.layout("id:settings-name")!;
  const save = opened.layout("id:settings-save")!;
  expect(save.x).toBeGreaterThanOrEqual(field.x + field.width);
  expect(save.y).toBeLessThan(field.y + field.height);
  expect(field.width).toBeLessThanOrEqual(360);
});
