import { expect, open, test } from "nsh/test";
import type { App } from "nsh/test";
import { crashStub } from "./store/crashStub";

const DRAFT_KEY = "forms.sign_up.draft";
const SETTINGS_KEY = "forms.settings";
const USERNAME_ANSWER = 750;
const USERNAME_DEBOUNCE_MS = 400;
const SERVER_ANSWER = 900;
const SEEDED_DRAFT = JSON.stringify({
  email: "", username: "", phone: "", referral: "", birth_date: "2011-11-11", meeting_time: "09:30",
  region: null, interests: [], plan: null, terms: false, newsletter: false, age: 21, favorite_color: "", budget: null, bio: "",
});
const SAVED_SETTINGS = JSON.stringify({ display_name: "", start_page: "feed", editor_style: "markdown", notifications: true, weekly_digest: false, font_scale: 1 });

async function runFor(app: App, ms: number): Promise<void> {
  for (let left = ms; left > 0; left -= 250) await app.clock!.runFor(Math.min(250, left));
}

async function desktop(storage: Record<string, string> = {}): Promise<App> {
  const app = await open("./forms_app.tsx", { clock: { time: 1793188800000 }, storage, modules: { "starter-native": crashStub() } as never });
  await app.waitFor("text:Create account");
  return app;
}

async function phone(storage: Record<string, string> = {}): Promise<App> {
  const app = await open("./forms_app.tsx", { platform: "ios", width: 390, height: 844, clock: { time: 1793188800000 }, storage, modules: { "starter-native": crashStub() } as never });
  await app.waitFor("text:Create account");
  return app;
}

function pickerSeconds(year: number, month: number, day: number): number {
  return Date.UTC(year, month - 1, day, 12) / 1000;
}

function nativeValue(app: App, selector: string): number {
  return (app.nativeProps(selector)!.props as { value: number }).value;
}

async function fillValid(app: App, code: string): Promise<void> {
  await app.press("text:Pick a date");
  await app.press("label:Oct 14, 2026");
  await app.type("id:signup-email", "ada@example.com");
  await app.type("id:signup-password", "correct horse");
  await app.type("id:signup-confirm", "correct horse");
  await app.type("id:signup-username", "ada2");
  await app.type("id:signup-bio", "Rustacean.");
  await runFor(app, USERNAME_ANSWER);
  await app.press("text:Pro");
  await app.press("role:checkbox[I accept the terms]");
  await app.type("id:signup-code", code);
  await app.clear("id:signup-email");
  await app.type("id:signup-email", "ada@example.com");
}

test("the_color_swatches_stay_small_chips", async () => {
  for (const app of [await desktop(), await phone()]) {
    expect(app.layout("id:signup-swatch-1")?.width ?? 999).toBeLessThanOrEqual(40);
  }
});

test("interests_keep_every_choice_and_name_each_once", async () => {
  const app = await desktop();
  await app.press("id:signup-interests");
  await app.press("text:Cycling");
  await app.press("text:Photography");
  await app.keyboard.press("escape");
  for (const name of ["Cycling", "Photography"]) expect(app.count(`id:signup-interests >> text:${name}`)).toBe(1);
});

test("the_birth_date_calendar_names_its_weekdays", async () => {
  const app = await desktop();
  await app.press("text:Pick a date");
  await app.waitFor("text:MON");
  await app.waitFor("text:SAT");
});

test("the_birth_date_calendar_opens_beside_its_field_on_a_phone", async () => {
  const app = await phone();
  await app.press("text:Pick a date");
  await app.waitFor("text:MON");
  const field = app.layout("id:signup-birth-date")!;
  const calendar = ["text:MON", "text:22"].map((part) => app.layout(part)!);
  const gapsAbove = calendar.map((part) => field.y - part.y - part.height);
  const gapsBelow = calendar.map((part) => part.y - field.y - field.height);
  const gaps = gapsAbove.every((gap) => gap >= 0) ? gapsAbove : gapsBelow;
  expect(Math.min(...gaps)).toBeGreaterThanOrEqual(0);
  expect(Math.min(...gaps)).toBeLessThan(120);
});

test("errors_wait_for_submit_then_follow_edits", async () => {
  const app = await desktop();
  await app.type("id:signup-email", "not-an-email");
  await app.type("id:signup-password", "correct horse");
  expect(app.shows("text:That is not an email")).toBe(false);
  await app.press("text:Create account");
  await app.waitFor("text:That is not an email");
  await app.clear("id:signup-email");
  await app.type("id:signup-email", "ada@example.com");
  await app.waitFor("text:That is not an email", { state: "gone" });
});

test("return_in_a_field_moves_on_instead_of_submitting", async () => {
  const app = await desktop();
  await app.type("id:signup-email", "not-an-email");
  await app.submit("id:signup-email");
  expect(app.shows("text:That is not an email")).toBe(false);
  await app.type("id:signup-password", "correct horse");
  expect(await app.value("id:signup-password")).toBe("correct horse");
});

test("a_failed_submit_scrolls_the_first_failing_row_into_view", async () => {
  const app = await open("./forms_app.tsx", { platform: "macos", width: 900, height: 700, clock: { time: 1793188800000 }, modules: { "starter-native": crashStub() } as never });
  await app.waitFor("text:Create account");
  await app.waitFor("id:signup-email");
  await app.scroll("id:forms-scroll", 900);
  await app.press("text:Create account");
  await app.waitUntil(() => (app.layout("id:signup-email")?.y ?? -1) >= 0, { timeout: 1000 });
});

test("the_username_check_debounces_and_drops_stale_answers", async () => {
  const app = await desktop();
  await app.type("id:signup-username", "ada");
  await app.clock!.runFor(200);
  expect(app.shows("text:That username is taken")).toBe(false);
  await runFor(app, USERNAME_DEBOUNCE_MS);
  await app.clear("id:signup-username");
  await app.type("id:signup-username", "ada2");
  await runFor(app, 300);
  expect(app.shows("text:That username is taken")).toBe(false);
  await app.clear("id:signup-username");
  await app.type("id:signup-username", "ada");
  expect(app.shows("text:That username is taken")).toBe(false);
  expect(app.shows("text:Checking…")).toBe(true);
  await runFor(app, USERNAME_ANSWER);
  await app.waitFor("text:That username is taken");
});

test("a_taken_username_reports_after_the_check", async () => {
  const app = await desktop();
  await app.type("id:signup-username", "grace");
  await app.waitFor("text:Checking…");
  await runFor(app, USERNAME_ANSWER);
  await app.waitFor("text:That username is taken");
});

test("submitting_focuses_the_first_invalid_field", async () => {
  const app = await desktop();
  await app.press("text:Create account");
  await app.waitFor("text:Enter your email");
  await app.type("id:signup-email", "x");
  expect(await app.value("id:signup-email")).toBe("x");
});

test("a_taken_answer_shows_while_the_field_keeps_focus", async () => {
  const app = await desktop();
  await app.type("id:signup-username", "grace");
  await app.waitFor("text:That username is taken");
  expect(app.shows("text:Available")).toBe(false);
});

test("a_server_error_lands_on_its_field_and_clears_on_edit", async () => {
  const app = await desktop();
  await fillValid(app, "000000");
  await app.press("text:Create account");
  await app.waitFor("text:Contacting the fake server…");
  await runFor(app, SERVER_ANSWER);
  await app.waitFor("text:That code was rejected. Any six digits work except 000000.");
  await app.clear("id:signup-code");
  await app.type("id:signup-code", "123456");
  await app.waitFor("text:That code was rejected. Any six digits work except 000000.", { state: "gone" });
});

test("submitting_creates_the_account", async () => {
  const app = await desktop();
  await fillValid(app, "123456");
  expect(DRAFT_KEY in app.storage()).toBe(true);
  await app.press("text:Create account");
  await runFor(app, SERVER_ANSWER);
  await app.waitFor("text:Account created for ada@example.com");
  expect(app.storage()[DRAFT_KEY]).toBeUndefined();
});

test("a_reverted_edit_rewrites_the_draft", async () => {
  const app = await desktop();
  await app.type("id:signup-email", "ada@example.com");
  await app.waitUntil(() => DRAFT_KEY in app.storage(), { timeout: 2000 });
  await app.clear("id:signup-email");
  await app.waitUntil(() => !(DRAFT_KEY in app.storage()), { timeout: 2000 });
});

test("a_swatch_picks_its_color", async () => {
  const app = await desktop();
  const first = app.texts().find((line) => /^#[0-9a-fA-F]{6}/.test(line));
  expect(app.accessibility("id:signup-swatch-1")!.selected).toBe(true);
  await app.press("label:Swatch 2");
  expect(app.accessibility("id:signup-swatch-1")!.selected).toBe(false);
  expect(app.accessibility("id:signup-swatch-2")!.selected).toBe(true);
  const second = app.texts().find((line) => /^#[0-9a-fA-F]{6}/.test(line));
  expect(first).toBeDefined();
  expect(second).toBeDefined();
  expect(second).not.toBe(first);
});

test("the_draft_autosaves_and_restores", async () => {
  let saved: Record<string, string> = {};
  {
    const app = await desktop();
    await app.press("text:Pick a date");
    await app.press("label:Oct 14, 2026");
    await app.type("id:signup-email", "ada@example.com");
    await app.type("id:signup-password", "correct horse");
    await runFor(app, 1000);
    const json = app.storage()[DRAFT_KEY] ?? "";
    expect(json).toContain("ada@example.com");
    expect(json).not.toContain("correct horse");
    saved = app.storage();
  }
  const app = await desktop(saved);
  await runFor(app, 1000);
  expect(app.value("id:signup-email")).toBe("ada@example.com");
  expect(nativeValue(app, "id:signup-birth-date")).toBe(pickerSeconds(2026, 10, 14));
});

test("the_seeded_draft_restores_the_pickers", async () => {
  const app = await desktop({ [DRAFT_KEY]: SEEDED_DRAFT });
  await app.waitUntil(() => nativeValue(app, "id:signup-birth-date") === pickerSeconds(2011, 11, 11), { timeout: 5000 });
  const time = new Date(nativeValue(app, "id:signup-time") * 1000);
  expect([time.getHours(), time.getMinutes()]).toEqual([9, 30]);
});

test("the_dirty_guard_blocks_back_until_discarded", async () => {
  const app = await desktop();
  await app.type("id:signup-email", "ada@example.com");
  app.onDialog((dialog) => {
    expect(dialog.title).toBe("Discard this draft?");
    return "Cancel";
  });
  await app.back();
  expect(app.shows("text:Create account")).toBe(true);
  app.onDialog(() => "Discard draft");
  await app.back();
  expect(await app.value("id:signup-email")).toBe("");
  expect(app.storage()[DRAFT_KEY]).toBeUndefined();
  await app.back();
  await app.waitFor("text:Nothing here yet");
  await app.waitFor("text:Create account", { state: "gone" });
});

test("a_failed_settings_save_does_not_say_saved", async () => {
  const app = await desktop({ [SETTINGS_KEY]: SAVED_SETTINGS });
  await app.press("text:App settings");
  await app.waitFor("text:Save settings");
  await app.press("text:Save settings");
  await runFor(app, SERVER_ANSWER);
  await app.waitFor("text:Enter a display name");
  expect(app.shows("text:Saved")).toBe(false);
});

test("settings_loads_saves_and_guards", async () => {
  const storage: Record<string, string> = { [SETTINGS_KEY]: JSON.stringify({ ...JSON.parse(SAVED_SETTINGS), display_name: "Ada" }) };
  const app = await desktop(storage);
  await app.press("text:App settings");
  await app.waitFor("text:Save settings");
  expect(await app.value("id:settings-name")).toBe("Ada");
  await app.type("id:settings-name", "Ada Lovelace");
  await app.press("text:Save settings");
  await runFor(app, SERVER_ANSWER);
  await app.waitFor("text:Saved");
  expect(app.storage()[SETTINGS_KEY]).toContain("Ada Lovelace");
  await app.type("id:settings-name", "Ada K");
  app.onDialog((dialog) => {
    expect(dialog.title).toBe("Discard your changes?");
    return "Cancel";
  });
  await app.back();
  expect(app.shows("text:Save settings")).toBe(true);
});

async function inShell(options: { width: number; height: number; platform: "android" | "macos" }, enter: string): Promise<App> {
  const app = await open("..", { clock: { time: 0 }, ...options, modules: { "starter-native": crashStub() } as never });
  await app.waitFor(enter);
  await app.press(enter);
  await app.waitFor("id:signup-email");
  return app;
}

test("the_phone_shows_one_header_with_the_first_row_below_it_and_the_last_button_above_the_tab_bar", async () => {
  const app = await inShell({ width: 390, height: 844, platform: "android" }, "id:tab-forms");
  expect(app.count("id:page-header")).toBe(1);
  const header = app.layout("id:page-header");
  expect((app.layout("id:signup-email")?.y ?? -1)).toBeGreaterThanOrEqual((header?.y ?? 0) + (header?.height ?? 0));
  await app.scroll("id:forms-scroll", 6000);
  const bar = app.layout("id:shell-tabbar");
  const last = app.layout("id:signup-open-settings");
  expect((last?.y ?? 9999) + (last?.height ?? 0)).toBeLessThanOrEqual(bar?.y ?? 0);
});

test("the_desktop_shows_one_header_with_the_first_row_below_it", async () => {
  const app = await inShell({ width: 1200, height: 800, platform: "macos" }, "id:nav-forms");
  expect(app.count("id:page-header")).toBe(1);
  const header = app.layout("id:page-header");
  expect((app.layout("id:signup-email")?.y ?? -1)).toBeGreaterThanOrEqual((header?.y ?? 0) + (header?.height ?? 0));
  await app.scroll("id:forms-scroll", 6000);
  const last = app.layout("id:signup-open-settings");
  expect((last?.y ?? 9999) + (last?.height ?? 0)).toBeLessThanOrEqual(800);
});

test("the_header_back_leaves_settings_for_sign_up_and_then_the_page", async () => {
  const app = await inShell({ width: 1200, height: 800, platform: "macos" }, "id:nav-forms");
  await app.scroll("id:forms-scroll", 6000);
  await app.press("id:signup-open-settings");
  await app.waitFor("id:settings-name");
  expect(app.count("id:page-header")).toBe(1);
  await app.press("role:button[Back]");
  await app.waitFor("id:signup-email");
  await app.waitFor("id:settings-name", { state: "gone" });
  await app.press("role:button[Back]");
  await app.waitFor("id:signup-email", { state: "gone" });
});

test("the_system_back_leaves_the_page_from_sign_up", async () => {
  const app = await inShell({ width: 1200, height: 800, platform: "macos" }, "id:nav-forms");
  await app.back();
  await app.waitFor("id:signup-email", { state: "gone" });
});

test("the_header_back_asks_before_a_draft_is_lost", async () => {
  const app = await inShell({ width: 390, height: 844, platform: "android" }, "id:tab-forms");
  await app.type("id:signup-email", "ada@example.com");
  await app.press("role:button[Back]");
  await app.waitFor("id:confirm-cancel");
  expect(app.texts().filter((text) => text === "Discard this draft?")).toEqual(["Discard this draft?"]);
  await app.press("id:confirm-cancel");
  await app.waitFor("id:confirm-cancel", { state: "gone" });
  expect(await app.value("id:signup-email")).toBe("ada@example.com");
});

test("the_desktop_pairs_the_sections_and_short_fields_side_by_side", async () => {
  const app = await inShell({ width: 1512, height: 944, platform: "macos" }, "id:nav-forms");
  const start = app.layout("id:signup-column-start")!;
  const end = app.layout("id:signup-column-end")!;
  expect(end.y).toBe(start.y);
  expect(end.x).toBeGreaterThan(start.x + start.width);
  for (const [left, right] of [["email", "username"], ["password", "confirm"], ["phone", "referral"]]) {
    const a = app.layout(`id:signup-${left}`)!;
    const b = app.layout(`id:signup-${right}`)!;
    expect(b.y).toBe(a.y);
    expect(b.x).toBeGreaterThan(a.x + a.width);
  }
});

test("a_phone_stacks_the_sections_and_fields_in_one_column", async () => {
  const app = await inShell({ width: 390, height: 844, platform: "android" }, "id:tab-forms");
  const start = app.layout("id:signup-column-start")!;
  const end = app.layout("id:signup-column-end")!;
  expect(end.x).toBe(start.x);
  expect(end.y).toBeGreaterThanOrEqual(start.y + start.height);
  const email = app.layout("id:signup-email")!;
  const username = app.layout("id:signup-username")!;
  expect(username.x).toBe(email.x);
  expect(username.y).toBeGreaterThanOrEqual(email.y + email.height);
  expect(email.x + email.width).toBeLessThanOrEqual(390);
});
