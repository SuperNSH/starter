import type { MenuItem } from "nsh/desktop";
import { expect, open, test, type App } from "nsh/test";

const WAIT = 5000;

// why: the test engine cannot reach the app's module state, so this app sets the in-memory secret store itself.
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

async function search(app: App, text: string): Promise<void> {
  await app.clear("id:palette-card");
  await app.type("id:palette-card", text);
}

async function runCommand(app: App, name: string): Promise<void> {
  await app.keyboard.press("mod+k");
  await app.waitFor("text:Go to");
  await app.type("id:palette-card", name);
  await app.press(`role:option[${name}]`);
  await app.waitFor("text:Go to", { state: "gone", timeout: WAIT });
}

test("the_status_bar_follows_tasks_inbox_network_errors_and_the_session", async () => {
  const app = await desktop(MEMORY_APP);
  for (const idle of ["Tasks: 0", "Unread: 0", "Online", "Signed out"]) {
    await app.waitFor(`text:${idle}`);
  }

  await runCommand(app, "Start sample task");
  await app.waitFor("id:status-tasks >> text:Tasks: 1");
  for (let step = 0; step < 24; step++) await app.clock?.runFor(250);
  await app.waitFor("id:status-tasks >> text:Tasks: 0");

  await app.setNetworkState({ kind: "none" });
  await app.waitFor("id:status-network >> text:Offline");

  await app.press("id:nav-platform");
  await app.press("id:platform-notifications-send");
  await app.waitFor("id:status-unread >> text:Unread: 1");
  await app.waitFor("id:status-degraded >> text:Notifications in app only");

  await app.press("id:nav-errors");
  await app.press("Network error");
  await app.waitFor("id:status-error >> text:/^Error: Could not reach the server/");

  await runCommand(app, "Sign in");
  await app.type("id:sign_in-email", "ada@example.com");
  await app.type("id:sign_in-password", "hunter22");
  await app.press("role:button[Sign in]");
  await app.waitFor("id:status-session >> text:Signed in: ada");
});

test("the_palette_lists_and_runs_the_shell_commands", async () => {
  const app = await phone();
  await app.waitFor("id:home-scroll");
  await app.keyboard.press("mod+k");
  await app.waitFor("text:Go to");
  await search(app, "Desktop apps only");
  expect(app.count("text:Desktop apps only")).toBeGreaterThanOrEqual(3);
  await search(app, "Restart the app");
  expect(app.enabled("role:option[Restart the app]")).toBe(false);
  await search(app, "Five one-second");
  expect(app.shows("Five one-second ticks in the background")).toBe(true);
  await app.clear("id:palette-card");
  const card = app.layout("id:palette-card");
  expect(card).not.toBeNull();
  expect((card as { width: number }).width).toBeLessThan(560);
  expect((card as { x: number }).x).toBeGreaterThanOrEqual(16);
  await app.back();
  await app.waitFor("text:Go to", { state: "gone", timeout: WAIT });

  await runCommand(app, "Copy diagnostics");
  const copied = app.clipboard() ?? "";
  expect(copied.startsWith("app: nsh-starter")).toBe(true);
  expect(copied.includes("tasks running: 0")).toBe(true);

  await runCommand(app, "Start the tour");
  await app.waitFor("text:Take the tour");

  await runCommand(app, "Gruvbox");
  await runCommand(app, "Dark appearance");
  await app.keyboard.press("mod+k");
  await app.waitFor("text:Go to");
  await search(app, "Gruvbox");
  expect(app.accessibility("role:option[Gruvbox]")!.checked).toBe("true");
  await search(app, "appearance");
  expect(app.accessibility("role:option[Dark appearance]")!.checked).toBe("true");
  expect(app.shows("Light appearance")).toBe(true);
});

type MenuEntry = { label?: string };

function has(menu: readonly (MenuItem | null | undefined | false)[], label: string): boolean {
  return menu.some((item) => item !== null && item !== undefined && item !== false && "label" in item && (item as MenuEntry).label === label);
}

test("leaving_a_page_that_replaced_the_menu_brings_the_shell_menu_back", async () => {
  const set: MenuItem[][] = [];
  const app = await open("..", {
    clock: { time: 0 },
    width: 1280,
    height: 800,
    platform: "linux",
    modules: { "nsh/desktop": { "Menu.setApplicationMenu": (items: MenuItem[] | null) => void set.push(items ?? []) } },
  });
  await app.waitFor("id:home-scroll");
  await app.press("id:nav-platform");
  await app.waitFor("id:status-route >> text:Platform");
  await app.waitUntil(() => set.some((menu) => has(menu, "File")), { timeout: WAIT });
  await app.press("id:nav-diagnostics");
  await app.waitFor("id:status-route >> text:Diagnostics");
  await app.waitUntil(() => {
    const menu = set.at(-1) ?? [];
    return has(menu, "Tools") && !has(menu, "File");
  }, { timeout: WAIT });
});
