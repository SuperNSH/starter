import { expect, open, test, type App, type OpenOptions } from "nsh/test";
import type { LayoutTreeNode } from "nsh/test";

async function runFor(opened: App, ms: number): Promise<void> {
  for (let left = ms; left > 0; left -= 250) await opened.clock!.runFor(Math.min(250, left));
}

function app(options: { platform?: "ios" | "macos" | "windows"; storage?: Record<string, string> | null; modules?: OpenOptions["modules"] } = {}): Promise<App> {
  return open("./system_app.tsx", {
    width: 1024,
    height: 3600,
    clock: { time: 0 },
    platform: options.platform ?? "ios",
    storage: options.storage ?? null,
    modules: options.modules ?? null,
  });
}

function desktop(): Promise<App> {
  return app({ platform: "macos" });
}

function reads(opened: App, id: string, value: string): Promise<void> {
  return opened.waitFor(`id:${id} >> text:${value}`);
}

function menubarCpu(opened: App): string | undefined {
  return opened.texts().find((line) => line.startsWith("CPU ") && line.endsWith("%"));
}

test("the_panel_runs_on_the_simulated_source_and_says_so", async () => {
  const opened = await app();
  await opened.waitFor("text:Battery, volume and brightness controls and desktop-style widgets.");
  expect(opened.count("text:Simulated")).toBeGreaterThanOrEqual(5);
  expect(opened.count("text:Needs access")).toBe(2);
  await opened.waitFor("text:Unavailable");
  await opened.waitFor("text:No system API reports power mode, and it has no stand-in");
  await reads(opened, "system-appearance", "Light");
});

test("the_sliders_change_the_volume_and_brightness_readouts", async () => {
  const opened = await app();
  await reads(opened, "system-volume", "60%");
  await opened.nativeEvent("label:Volume", "change", { value: -1000 });
  await reads(opened, "system-volume", "Muted");
  await opened.nativeEvent("label:Volume", "change", { value: 1000 });
  await reads(opened, "system-volume", "100%");
  await reads(opened, "system-brightness", "70%");
  await opened.nativeEvent("label:Brightness", "change", { value: -1000 });
  await reads(opened, "system-brightness", "0%");
});

test("mute_and_the_radio_switches_change_their_readouts", async () => {
  const opened = await app();
  await reads(opened, "system-volume", "60%");
  await opened.press("role:switch[Mute]");
  await reads(opened, "system-volume", "Muted");
  await opened.press("role:switch[Mute]");
  await reads(opened, "system-volume", "60%");
  await reads(opened, "system-wifi", "On");
  await opened.press("role:switch[Wi-Fi]");
  await reads(opened, "system-wifi", "Off");
});

test("bluetooth_and_focus_read_nothing_until_their_button_is_pressed", async () => {
  const opened = await app();
  await reads(opened, "system-bluetooth", "Not read");
  await reads(opened, "system-dnd", "Not read");
  expect(opened.count("role:switch[Bluetooth]")).toBe(0);
  expect(opened.count("id:system-bluetooth-devices")).toBe(0);
  await opened.press("label:Show Bluetooth");
  await reads(opened, "system-bluetooth", "Off");
  await opened.waitFor("id:system-bluetooth-devices >> text:AirPods Pro");
  await opened.waitFor("id:system-bluetooth-devices >> text:Connected");
  await opened.press("role:switch[Bluetooth]");
  await reads(opened, "system-bluetooth", "On");
  await opened.press("label:Allow Focus status");
  await reads(opened, "system-dnd", "Off");
  await opened.press("role:switch[Do not disturb]");
  await reads(opened, "system-dnd", "On");
  expect(opened.count("text:Needs access")).toBe(0);
});

test("the_bluetooth_choice_is_remembered", async () => {
  const opened = await app({ storage: { "system.bluetooth": "shown" } });
  await opened.waitFor("id:system-bluetooth-devices >> text:Magic Keyboard");
  expect(opened.count("label:Show Bluetooth")).toBe(0);
  await opened.waitFor("label:Allow Focus status");
});

test("the_battery_drains_and_charges_on_the_clock", async () => {
  const opened = await app();
  await reads(opened, "system-battery", "72%");
  await runFor(opened, 10000);
  await reads(opened, "system-battery", "70%");
  await opened.press("role:switch[Plugged in]");
  await reads(opened, "system-battery", "70% · Charging");
  await runFor(opened, 5000);
  await reads(opened, "system-battery", "75% · Charging");
  await opened.waitFor("id:system-widget-battery");
  expect(opened.shows("75% · Charging")).toBe(true);
});

test("the_clock_advances_with_the_manual_clock", async () => {
  const opened = await app();
  await opened.waitFor("text:00:00:00");
  await runFor(opened, 65000);
  await opened.waitFor("text:00:01:05");
  await opened.waitFor("text:January 1, 1970");
});

test("a_widget_is_added_from_the_catalog_and_removed_in_edit_mode", async () => {
  const opened = await app();
  await opened.waitFor("text:6 widgets");
  expect(opened.count("id:system-widget-network")).toBe(0);
  await opened.press("label:Add Network");
  await opened.waitFor("text:7 widgets");
  await opened.waitFor("id:system-widget-network");
  await opened.waitFor("text:Every widget is on the board");
  await opened.press("label:Edit widgets");
  await opened.press("label:Remove Clock");
  await opened.waitFor("text:6 widgets");
  await opened.waitFor("id:system-widget-clock", { state: "gone", timeout: 1000 });
  await opened.waitFor("label:Add Clock");
});

test("a_widget_moves_and_resizes_in_edit_mode", async () => {
  const opened = await app();
  await opened.waitFor("text:Order: Clock M, Battery S, CPU S, Memory S, Weather M, Calendar M");
  expect(opened.count("label:Move Clock later")).toBe(0);
  await opened.press("label:Edit widgets");
  await opened.press("label:Move Clock later");
  await opened.waitFor("text:Order: Battery S, Clock M, CPU S, Memory S, Weather M, Calendar M");
  await opened.nativeEvent("id:system-size-cpu", "change", { index: 2 });
  await opened.waitFor("text:Order: Battery S, Clock M, CPU L, Memory S, Weather M, Calendar M");
  await opened.nativeEvent("id:system-size-clock", "change", { index: 0 });
  await opened.waitFor("id:system-clock-digital", { state: "gone", timeout: 1000 });
});

test("a_saved_board_is_restored", async () => {
  const saved = '{"widgets":[{"kind":"Network","size":"L"},{"kind":"Clock","size":"S"}]}';
  const opened = await app({ storage: { "system.widgets": saved } });
  await opened.waitFor("text:Order: Network L, Clock S");
  await opened.waitFor("text:2 widgets");
  await opened.waitFor("label:Add Battery");
});

test("the_menu_bar_item_opens_the_charts", async () => {
  const opened = await app();
  await opened.waitFor("label:Menu bar CPU");
  expect(opened.shows("System load")).toBe(false);
  await opened.press("label:Menu bar CPU");
  await opened.waitFor("text:System load");
  await opened.waitFor("label:CPU load");
  await opened.waitFor("label:Memory in use");
});

test("the_floaters_say_where_they_run", async () => {
  const opened = await app();
  await opened.waitFor("text:The notch floater is an AppKit panel: macOS only.");
  await opened.waitFor("text:The desktop clock is a window of its own: desktops only.");
  expect(opened.count("role:switch[Desktop clock]")).toBe(0);
});

test("the_desktop_clock_opens_and_closes_its_own_window", async () => {
  const opened = await desktop();
  await reads(opened, "system-desktop-clock", "Closed");
  expect(opened.windowIds()).not.toContain("system-clock");
  await opened.press("role:switch[Desktop clock]");
  await reads(opened, "system-desktop-clock", "Open: borderless, transparent, click-through, above other windows");
  expect(opened.windowIds()).toContain("system-clock");
  await opened.waitFor("text:UTC · clicks pass through");
  await opened.press("role:switch[Desktop clock]");
  await reads(opened, "system-desktop-clock", "Closed");
  expect(opened.windowIds()).not.toContain("system-clock");
});

test("the_simulated_metrics_say_so_and_move_on_the_clock", async () => {
  const opened = await app({ modules: { "starter-native": { "System.METRICS_SUPPORTED": true } } });
  await opened.waitFor("id:system-widget-cpu-source >> text:Simulated");
  await opened.waitFor("id:system-widget-memory-source >> text:Simulated");
  const before = menubarCpu(opened);
  if (before === undefined) throw new Error("no CPU reading in the menu bar");
  const seen = [before];
  for (let step = 0; step < 5; step++) {
    await opened.clock!.runFor(1000);
    const now = menubarCpu(opened);
    if (now === undefined) throw new Error("the CPU reading went");
    seen.push(now);
  }
  expect(seen.some((now) => now !== before)).toBe(true);
  await opened.press("label:Menu bar CPU");
  await opened.waitFor("id:system-menubar-source >> text:Simulated");
  await opened.waitFor("text:Simulated metrics, one sample a second");
});

test("the_battery_bar_fills_as_far_as_its_readout_says", async () => {
  const opened = await desktop();
  await reads(opened, "system-battery", "72%");
  const find = (nodes: LayoutTreeNode[]): LayoutTreeNode | undefined => {
    for (const node of nodes) {
      const found = node.testID === "system-battery-bar" ? node : find(node.children);
      if (found) return found;
    }
    return undefined;
  };
  const bar = find(opened.layoutTree())!;
  const fill = bar.children[0].children[0];
  expect(Math.abs(fill.frame.width / bar.frame.width - 0.72)).toBeLessThan(0.005);
});

test("the_controls_and_the_widgets_sit_in_two_columns_until_the_window_is_narrow", async () => {
  const wide = await app();
  await wide.waitFor("id:system-widget-count");
  const controls = wide.layout("id:system-column-controls")!;
  const widgets = wide.layout("id:system-column-widgets")!;
  expect(widgets.y).toBe(controls.y);
  expect(widgets.x).toBeGreaterThan(controls.x + controls.width);
  const narrow = await open("./system_app.tsx", { width: 700, height: 3600, clock: { time: 0 }, platform: "ios" });
  await narrow.waitFor("id:system-widget-count");
  const top = narrow.layout("id:system-column-controls")!;
  const below = narrow.layout("id:system-column-widgets")!;
  expect(below.x).toBe(top.x);
  expect(below.y).toBeGreaterThan(top.y + top.height);
});

test("a_readout_sits_by_its_name_and_the_levels_share_a_row", async () => {
  const opened = await open("./system_app.tsx", { width: 1600, height: 1200, clock: { time: 0 }, platform: "macos", storage: null });
  await reads(opened, "system-battery", "72%");
  const name = opened.layout("text:Volume")!;
  const readout = opened.layout("id:system-volume")!;
  expect(readout.x - (name.x + name.width)).toBeLessThan(160);
  const battery = opened.layout("id:system-battery")!;
  expect(readout.y).toBe(battery.y);
  expect(readout.x).toBeGreaterThan(battery.x + battery.width);
});
