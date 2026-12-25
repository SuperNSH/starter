import { keymap, type OS } from "nsh";
import type { MenuItem } from "nsh/desktop";
import { expect, open, test, type App, type OpenOptions } from "nsh/test";
import { sidebar, title as routeTitle } from "../src/app/pages";
import { HOME, fromUrl, parse } from "../src/app/routes";
import { initialOf } from "../src/shell/AccountMenu";
import { backStep } from "../src/shell/backOrder";
import { linkIn } from "../src/shell/DeepLink";
import { numberedPages } from "../src/shell/Menus";
import { pageKey, sidebarKeyOn } from "../src/shell/host";
import { trailFor } from "../src/shell/PageScreen";
import { trayAppliesTo } from "../src/shell/Tray";
import { PALETTES } from "../src/store/appearance";
import { eventOf, transition } from "../src/store/lifecycle";
import { UndoHistory, type Change } from "../src/store/undo";
import * as design from "../src/ui/Design";

const WAIT = 5000;
const COLLAPSE = 1000;

// why: the test engine cannot reach the app's module state, so the app's own engine sets the in-memory secret store before App mounts.
const MEMORY_APP = "./fixtures/shell/app_memory.tsx";

function phone(): Promise<App> {
  return open("..", { clock: { time: 0 } });
}

function desktop(entry = "..", ): Promise<App> {
  return open(entry, { clock: { time: 0 }, width: 1280, height: 800 });
}

function linux(): Promise<App> {
  return open("..", { clock: { time: 0 }, width: 1280, height: 800, platform: "linux" });
}

async function runCommand(app: App, name: string): Promise<void> {
  await app.keyboard.press("mod+k");
  await app.waitFor("text:Go to");
  await app.type("id:palette-card", name);
  await app.press(`role:option[${name}]`);
  await app.waitFor("text:Go to", { state: "gone", timeout: WAIT });
}

type Item = MenuItem | null | undefined | false;

function isItem(item: Item): item is MenuItem {
  return item !== null && item !== undefined && item !== false;
}

function isAction(item: Item): item is Exclude<MenuItem, { type: "separator" }> {
  return isItem(item) && !("type" in item) && item.submenu === undefined;
}

function submenu(items: readonly Item[], label: string): readonly Item[] {
  const found = items.find((item) => isItem(item) && !("type" in item) && item.label === label && item.submenu !== undefined);
  if (!found || !isItem(found) || "type" in found || found.submenu === undefined) throw new Error(`no ${label} menu`);
  return found.submenu;
}

// why: a role item's label is the platform's and headless has none, so its role stands in.
function actions(items: readonly Item[]): [string, boolean | null | undefined, boolean | undefined][] {
  return items.filter(isAction).map((item) => [item.label ?? item.role ?? "", item.checked, !item.disabled]);
}

test("deep_links_parse_into_routes", () => {
  expect(parse([])).toBe(HOME);
  expect(parse(["settings"])).toBe("settings");
  expect(parse(["diagnostics"])).toBe("diagnostics");
  expect(parse(["nope"])).toBeNull();
  expect(parse(["settings", "extra"])).toBeNull();
  expect(fromUrl("nsh-starter://settings")).toBe("settings");
  expect(fromUrl("other://settings")).toBeNull();
});

test("the_back_order_is_overlays_pages_then_the_exit_ask", () => {
  expect(backStep(2, false)).toBe("popPage");
  expect(backStep(1, false)).toBe("popPage");
  expect(backStep(0, false)).toBe("askExit");
  expect(backStep(0, true)).toBe("exit");
  expect(backStep(1, true)).toBe("popPage");
});

test("the_lifecycle_machine_follows_the_engine_events", () => {
  expect(transition("starting", "becameActive")).toBe("active");
  expect(transition("active", "resignedActive")).toBe("inactive");
  expect(transition("inactive", "enteredBackground")).toBe("backgrounded");
  expect(transition("backgrounded", "becameActive")).toBe("active");
  expect(transition("starting", "enteredBackground")).toBe("backgrounded");
  expect(eventOf("background")).toBe("enteredBackground");
});

test("undo_history_is_bounded", () => {
  const diagnostics = (count: number): Change => ({ kind: "nav", routes: Array.from({ length: count }, () => "diagnostics") });
  let history = new UndoHistory();
  expect(history.stepBack((change) => change)).toBeNull();
  for (let depth = 0; depth < 60; depth++) history = history.record(Array.from({ length: depth }, () => "diagnostics"));
  const home: Change = { kind: "nav", routes: [HOME] };
  const back = history.stepBack(() => home) ?? null;
  expect(back === null ? null : back.entry.change).toEqual(diagnostics(59));
  const forward = back === null ? null : back.history.stepForward(() => home);
  expect(forward === null ? null : forward.entry.change).toEqual(home);
  const again = forward === null ? null : forward.history.stepForward(() => home);
  expect(again).toBeNull();
});

test("the_sidebar_key_parses_on_every_os", () => {
  const systems: OS[] = ["ios", "android", "macos", "windows", "linux", "web"];
  for (const os of systems) {
    const key = sidebarKeyOn(os);
    expect(() => keymap.label(key)).not.toThrow();
  }
});

test("a_later_launch_carries_its_link_among_other_arguments", () => {
  expect(linkIn(["--flag", "nsh-starter://items/4"])).toBe("nsh-starter://items/4");
  expect(linkIn(["other://x"])).toBeNull();
});

test("the_initial_is_the_first_letter_upper_case", () => {
  expect(initialOf("ada")).toBe("A");
  expect(initialOf("  émile")).toBe("É");
  expect(initialOf("")).toBe("");
});

test("only_windows_and_linux_take_the_tray_from_here", () => {
  expect(trayAppliesTo("windows")).toBe(true);
  expect(trayAppliesTo("linux")).toBe(true);
  expect(trayAppliesTo("macos")).toBe(false);
  expect(trayAppliesTo("ios")).toBe(false);
  expect(trayAppliesTo("web")).toBe(false);
});

test("the_numbered_pages_are_the_first_nine", () => {
  const numbered = numberedPages();
  expect(numbered.length).toBe(Math.min(sidebar().length, 9));
  expect(numbered[0]).toEqual([1, sidebar()[0]]);
  expect(pageKey(9)).toBe("mod+9");
});

test("back_pops_a_page_then_asks_to_exit", async () => {
  const app = await phone();
  await app.waitFor("id:home-scroll");

  await app.press("id:page-settings");
  await app.waitFor("text:Language");
  await app.keyboard.press("mod+k");
  await app.waitFor("text:Go to");

  await app.back();
  await app.waitUntil(() => app.count("text:Go to") === 0 && app.count("text:Language") >= 1, { timeout: WAIT });

  await app.back();
  await app.waitUntil(() => app.count("text:Language") === 0, { timeout: WAIT });

  await app.back();
  await app.waitFor("text:Quit nsh-starter?");
  await app.press("role:button[Cancel]");
  await app.waitFor("text:Quit nsh-starter?", { state: "gone", timeout: WAIT });

  await app.back();
  await app.waitFor("text:Quit nsh-starter?");
});

test("the_palette_opens_and_navigates", async () => {
  const app = await phone();
  await app.waitFor("id:home-scroll");
  await app.keyboard.press("mod+k");
  await app.waitFor("text:Go to");
  await app.type("id:palette-card", "Diagnostics");
  await app.press("role:option[Diagnostics]");
  await app.waitUntil(() => app.count("text:Go to") === 0 && app.count("text:Start sample task") >= 1, { timeout: WAIT });
});

test("the_desktop_width_takes_the_sidebar", async () => {
  const app = await desktop();
  await app.waitFor("id:sidebar-rail-toggle");
  await app.waitFor("text:Home");
  await app.waitFor("text:Active");

  await app.press("id:nav-settings");
  await app.waitFor("text:Language");

  const narrow = await phone();
  await narrow.waitFor("id:home-scroll");
  expect(narrow.count("id:sidebar-rail-toggle")).toBe(0);
});

test("the_phone_header_is_one_44_point_row_under_the_safe_area_with_an_18_point_title", async () => {
  const app = await open("..", { clock: { time: 0 }, platform: "android", safeArea: { top: 24 } });
  await app.press("text:Native vs app");
  await app.waitFor("id:page-header");
  expect(app.layout("id:page-header")?.height).toBe(44 + 24);
  expect(app.spanStyle("id:page-header >> text:Native vs app")?.fontSize).toBe(18);

  const wide = await open("..", { clock: { time: 0 }, width: 1280, height: 800, platform: "macos" });
  await wide.press("id:nav-diagnostics");
  await wide.waitFor("id:page-header");
  expect(wide.layout("id:page-header")?.height).toBe(52);
  expect(wide.spanStyle("id:page-header >> text:Diagnostics")?.fontSize).toBe(14);
});

test("the_header_keeps_its_buttons_clear_of_window_controls_on_the_right", () => {
  expect(trailFor(0, 8)).toBe(design.sized(design.space.page));
  expect(trailFor(120, 8)).toBe(124);
  expect(trailFor(120, 0)).toBe(132);
});

test("the_sidebar_collapses_and_comes_back", async () => {
  const app = await desktop();
  await app.waitFor("id:nav-settings");
  await app.keyboard.press("ctrl+mod+s");
  await app.waitFor("id:nav-forms", { state: "gone", timeout: COLLAPSE });
  await app.press("label:Show sidebar");
  await app.waitFor("id:nav-settings");
  await app.keyboard.press("ctrl+mod+s");
  await app.waitFor("id:nav-forms", { state: "gone", timeout: COLLAPSE });
});

test("the_lifecycle_watch_follows_the_environment", async () => {
  const app = await desktop();
  await app.waitFor("text:Active");
  await app.setLifecycle("background");
  await app.waitFor("text:Backgrounded");
  await app.setLifecycle("active");
  await app.waitFor("text:Active");
});

test("a_link_of_the_claimed_scheme_opens_its_page", async () => {
  const app = await phone();
  await app.waitFor("id:home-scroll");
  await app.openWithUrl("nsh-starter://settings");
  await app.waitFor("id:settings-name");
});

test("desktop_commands_are_offered_where_they_work", async () => {
  const app = await linux();
  await app.waitFor("text:Home");
  await app.keyboard.press("mod+k");
  await app.waitFor("text:Go to");
  await app.type("id:palette-card", "Restart the app");
  expect(app.enabled("role:option[Restart the app]")).toBe(true);
  await app.clear("id:palette-card");
  await app.type("id:palette-card", "Open config folder");
  expect(app.shows("This platform keeps no files for the app")).toBe(true);
  expect(app.enabled("role:option[Open config folder]")).toBe(false);
});

test("mod_and_a_digit_open_the_first_sidebar_pages", async () => {
  const pages = sidebar();
  const app = await desktop();
  await app.waitFor("id:status-route >> text:Home");
  await app.keyboard.press("mod+3");
  await app.waitFor(`id:status-route >> text:${routeTitle(pages[2])}`);
  await app.keyboard.press("mod+1");
  await app.waitFor("id:status-route >> text:Home");
});

test("the_tenth_page_has_no_shortcut", async () => {
  expect(sidebar().length).toBeGreaterThan(9);
  expect(numberedPages().some(([n]) => n === 10)).toBe(false);
  expect(numberedPages().length).toBe(9);
  const app = await desktop();
  await app.waitFor("id:status-route >> text:Home");
});

function captureMenu(options: OpenOptions): { set: MenuItem[][]; options: OpenOptions } {
  const set: MenuItem[][] = [];
  return {
    set,
    options: { ...options, modules: { "nsh/desktop": { "Menu.setApplicationMenu": (items: MenuItem[] | null) => void set.push(items ?? []) } } },
  };
}

function latest(set: MenuItem[][]): MenuItem[] {
  const menu = set.at(-1);
  if (menu === undefined || menu.length === 0) throw new Error("the app set no menu");
  return menu;
}

test("the_application_menu_has_edit_language_theme_tools_and_diagnostics", async () => {
  const capture = captureMenu({ clock: { time: 0 }, width: 1280, height: 800, platform: "linux" });
  const app = await open("..", capture.options);
  await app.waitFor("text:Home");
  const menu = latest(capture.set);

  const edit = actions(submenu(menu, "Edit")).map(([label]) => label);
  expect(edit).toEqual(["undo", "redo", "cut", "copy", "paste", "selectAll"]);

  const view = submenu(menu, "View");
  const languages = actions(submenu(view, "Language"));
  expect(languages).toContainEqual(["English", true, true]);
  expect(languages).toContainEqual(["中文", false, true]);
  const themes = actions(submenu(view, "Theme"));
  expect(themes.length).toBe(PALETTES.length);
  expect(themes[0]).toEqual(["Default", true, true]);

  const tools = actions(submenu(menu, "Tools"));
  expect(tools).toContainEqual(["Start sample task", undefined, true]);
  expect(tools).toContainEqual(["Restart the app", undefined, true]);
  expect(tools).toContainEqual(["Sign out", undefined, false]);

  const window = actions(submenu(menu, "Window"));
  expect(window.some(([label]) => label === "Diagnostics")).toBe(true);
  const go = actions(submenu(menu, "Go"));
  expect(go[0][0].startsWith("Home")).toBe(true);
  expect(go[0][0].endsWith("1")).toBe(true);

  await runCommand(app, "Gruvbox");
  const after = actions(submenu(submenu(latest(capture.set), "View"), "Theme"));
  expect(after).toContainEqual(["Gruvbox", true, true]);
  expect(after).toContainEqual(["Default", false, true]);
});

test("the_account_menu_signs_in_and_out", async () => {
  const app = await desktop(MEMORY_APP);
  await app.waitFor("id:account-menu");
  await app.press("label:Account");
  await app.press("role:menuitem[Sign in]");
  await app.type("id:sign_in-email", "ada@example.com");
  await app.type("id:sign_in-password", "hunter22");
  await app.press("role:button[Sign in]");

  await app.waitFor("label:ada");
  await app.press("label:ada");
  await app.waitFor("text:ada@example.com");
  await app.waitFor("role:menuitem[Settings]");
  await app.press("role:menuitem[Sign out]");
  await app.waitFor("label:Account");
  await app.waitFor("id:status-session >> text:Signed out");
});

test("a_panicking_page_shows_the_boundary_and_tries_again", async () => {
  const app = await open("./fixtures/shell/guarded.tsx", { clock: { time: 0 } });
  await app.waitFor("id:page-failed >> text:This page failed");
  expect(app.count("text:/the page read a missing field/")).toBe(0);
  await app.press("role:button[Try again]");
  await app.waitFor("text:The page drew");
});

test("mod_comma_opens_settings_and_asking_again_brings_it_to_the_front", async () => {
  const app = await open("..", { clock: { time: 0 }, width: 1280, height: 800, platform: "macos" });
  await app.waitFor("text:Home");
  await app.keyboard.press("mod+,");
  await app.waitUntil(() => app.windowIds().includes("settings"), { timeout: WAIT });
  expect(app.window("settings").state()?.focused).toBe(true);
  await app.press("id:sidebar-command");
  expect(app.window("settings").state()?.focused).toBe(false);
  await app.press("id:sidebar-settings");
  expect(app.window("settings").state()?.focused).toBe(true);
  expect(app.window("main").state()?.focused).toBe(false);
});

test("the_phone_home_has_no_header_and_its_pages_keep_theirs", async () => {
  const app = await phone();
  await app.waitFor("id:home-scroll");
  expect(app.shows("id:page-header")).toBe(false);
  await app.press("id:page-settings");
  await app.waitFor("text:Language");
  await app.waitFor("id:page-header");
});

for (const os of ["macos", "windows", "linux"] as const) {
  test(`the_narrow_home_keeps_clear_of_the_window_buttons_on_${os}`, async () => {
    const app = await open("..", { clock: { time: 0 }, width: 365, height: 900, platform: os });
    await app.waitFor("id:home-scroll");
    const header = app.layout("id:page-header")!;
    expect(header.height).toBe(design.height.titleBar);
    expect(app.layout("id:home-scroll >> text:nsh-starter")!.y).toBeGreaterThanOrEqual(header.y + header.height);
  });
}
