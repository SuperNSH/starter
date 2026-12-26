import { expect, open, test } from "nsh/test";
import theme from "../themes/theme.json";
import * as design from "../src/ui/Design";
import { CUSTOM_TOKENS, hue, mixWithWhite, withAlpha } from "../src/ui/Tokens";
import { DIALOG, GROUND_CLEAR, GROUND_LINUX_BLURRED, GROUND_MAC, GROUND_WINDOWS, IN_APP, OVERLAY_CLEAR, PANEL, TINT_DARK, TINT_LIGHT, TOAST, WASH_DARK, WASH_LIGHT, ground, lookOf, overlay, plain, supportsGlass, windowAttributes, POPUP_FROST } from "../src/ui/Glass";
import { FONTS } from "../src/ui/Fonts";
import { nativeOn } from "../src/ui/Mix";
import type { MixControl } from "../src/ui/Mix";
import type { OS } from "nsh";
import type { App, Platform } from "nsh/test";

async function runFor(app: App, ms: number): Promise<void> {
  for (let left = ms; left > 0; left -= 250) await app.clock!.runFor(Math.min(250, left));
}

const EVERY_OS: OS[] = ["ios", "android", "macos", "windows", "linux", "web"];

function declared(): Record<string, unknown> {
  const vars = theme.cssVars as Record<string, Record<string, unknown>>;
  return { ...vars.theme, ...vars.light, ...vars.dark };
}

test("controls_are_glass_only_with_glass_on_in_dark_mode", () => {
  expect(lookOf("glass", true)).toBe("glass");
  expect(lookOf("glass", false)).toBe("solid");
  for (const material of ["classic", "transparent", "solid"] as const) {
    expect(lookOf(material, true)).toBe("solid");
    expect(lookOf(material, false)).toBe("solid");
  }
});

test("the_mix_table_takes_the_system_control_where_it_looks_best", () => {
  const picks = (os: OS) => (["switch", "checkbox", "radio", "segmented", "select", "slider", "stepper", "date", "time", "color", "alert", "actionSheet"] as MixControl[]).filter((control) => nativeOn(control, os));
  expect(picks("macos")).toEqual(["switch", "select", "slider", "color", "alert"]);
  expect(picks("ios")).toEqual(["switch", "segmented", "select", "slider", "stepper", "date", "time", "color", "alert", "actionSheet"]);
  expect(picks("android")).toEqual(["radio"]);
  for (const os of ["windows", "linux", "web"] as OS[]) expect(picks(os)).toEqual([]);
});

test("every_custom_token_is_declared", () => {
  const names = declared();
  for (const name of CUSTOM_TOKENS) expect(names[name]).toBeDefined();
});

test("the_ground_is_opaque_without_glass_or_without_a_window_material", () => {
  const background = "#111111";
  for (const os of EVERY_OS) {
    for (const version of [26, 15, 31]) {
      const classic = ground(background, "solid", os, version, true);
      expect(classic).toEqual(plain(background));
    }
  }
  expect(ground(background, "glass", "android", 31, true).fill).toBe(background);
  expect(ground(background, "glass", "web", 0, false).fill).toBe(background);
});

test("the_ground_takes_the_system_material_of_each_desktop", () => {
  const dark = "#0c0e11";
  const light = "#f6f7f9";
  const liquid = ground(dark, "glass", "macos", 26, true);
  expect(liquid.glass && liquid.blur === null && liquid.macosBackdrop === null).toBe(true);
  expect(liquid.tint).toBe(withAlpha(dark, TINT_DARK));
  expect(liquid.fill).toBe(withAlpha(dark, WASH_DARK));

  const liquidLight = ground(light, "glass", "macos", 26, false);
  expect(liquidLight).toEqual(plain(light));

  const preLiquid = ground(dark, "glass", "macos", 15, true);
  expect(!preLiquid.glass && preLiquid.tint === null && preLiquid.blur === null).toBe(true);
  expect(preLiquid.fill).toBe(withAlpha(dark, GROUND_MAC));
  expect(preLiquid.macosBackdrop).toEqual({ material: "underWindowBackground", blending: "behindWindow", state: "active" });

  const windows = ground(dark, "glass", "windows", 10, true);
  expect(windows.fill).toBe(withAlpha(dark, GROUND_WINDOWS));
  expect(!windows.glass && windows.tint === null && windows.blur === null).toBe(true);
  expect(windows.macosBackdrop).toBeNull();

  expect(ground(dark, "glass", "linux", 6, true)).toEqual(plain(withAlpha(dark, 0.88)));
  expect(ground(light, "glass", "linux", 6, false)).toEqual(plain(light));
  expect(ground(dark, "glass", "linux", 6, true, true, true)).toEqual(plain(withAlpha(dark, GROUND_LINUX_BLURRED)));
  expect(ground(dark, "glass", "windows", 10, true, true, true).fill).toBe(withAlpha(dark, GROUND_WINDOWS));
});

test("overlays_frost_where_something_blurs_behind_them", () => {
  const panel = "#1e2023";
  for (const os of EVERY_OS) {
    expect(overlay(panel, "dialog", "solid", os, 26)).toEqual(plain(panel));
  }
  for (const surface of ["popover", "toast", "dialog"] as const) {
    for (const os of ["windows", "macos", "ios", "web"] as OS[]) {
      const classic = overlay(panel, surface, "classic", os, 26);
      expect(classic.glass).toBe(false);
      expect(classic.fill).toBe(withAlpha(panel, POPUP_FROST));
      expect(classic.blur).toEqual({ radius: 14, saturate: 1.4 });
    }
    expect(overlay(panel, surface, "classic", "android", 30)).toEqual(plain(panel));
    for (const material of ["glass", "classic"] as const) expect(overlay(panel, surface, material, "linux", 0)).toEqual(plain(panel));
  }
  const liquid = overlay(panel, "popover", "glass", "macos", 26);
  expect(liquid.glass && liquid.tint === null && liquid.macosBackdrop === null).toBe(true);
  expect(liquid.blur).toEqual({ radius: 28, saturate: 1.7 });
  expect(liquid.fill).toBe(withAlpha(panel, PANEL));
  expect(overlay(panel, "toast", "glass", "macos", 26).fill).toBe(withAlpha(panel, TOAST));
  const frosted = overlay(panel, "dialog", "glass", "macos", 15);
  expect(frosted.glass).toBe(false);
  expect(frosted.blur).toEqual({ radius: 24, saturate: 1.4 });
  expect(frosted.fill).toBe(withAlpha(panel, DIALOG));
  for (const [os, version] of [
    ["ios", 18],
    ["android", 31],
    ["web", 0],
    ["windows", 10],
  ] as const) {
    const inApp = overlay(panel, "popover", "glass", os, version);
    expect(!inApp.glass && inApp.tint === null).toBe(true);
    expect(inApp.blur).toEqual({ radius: 24, saturate: 1.6 });
    expect(inApp.fill).toBe(withAlpha(panel, IN_APP));
  }
  for (const [os, version] of [
    ["ios", 26],
    ["android", 33],
  ] as const) {
    const nativeGlass = overlay(panel, "popover", "glass", os, version);
    expect(nativeGlass.glass && nativeGlass.tint === null).toBe(true);
    expect(nativeGlass.blur).toEqual({ radius: 24, saturate: 1.6 });
    expect(nativeGlass.fill).toBe(withAlpha(panel, IN_APP));
  }
});

test("menus_are_the_clearest_overlay_and_stay_legible_where_nothing_blurs", () => {
  const panel = "#1e2023";
  const alphaOf = (color: string) => parseInt(color.slice(7, 9), 16);
  for (const [os, version] of [
    ["android", 31],
    ["android", 35],
    ["windows", 10],
    ["web", 0],
    ["ios", 26],
    ["macos", 15],
  ] as const) {
    const menu = overlay(panel, "menu", "glass", os, version);
    expect(menu.glass).toBe(false);
    expect(menu.blur).toEqual({ radius: 32, saturate: 1.8 });
    expect(alphaOf(menu.fill)).toBeLessThan(alphaOf(overlay(panel, "popover", "glass", os, version).fill));
  }
  const liquid = overlay(panel, "menu", "glass", "macos", 26);
  expect(liquid.glass && liquid.blur === null).toBe(true);
  for (const [os, version] of [
    ["linux", 0],
    ["android", 30],
  ] as const) expect(overlay(panel, "menu", "glass", os, version)).toEqual(plain(panel));
  expect(overlay(panel, "menu", "solid", "android", 35)).toEqual(plain(panel));
  expect(overlay(panel, "menu", "glass", "android", 35, false)).toEqual(plain(panel));
});

test("supports_glass_matches_liquid_and_android_13", () => {
  expect(supportsGlass("macos", 26)).toBe(true);
  expect(supportsGlass("macos", 15)).toBe(false);
  expect(supportsGlass("ios", 26)).toBe(true);
  expect(supportsGlass("ios", 18)).toBe(false);
  expect(supportsGlass("android", 33)).toBe(true);
  expect(supportsGlass("android", 31)).toBe(false);
  expect(supportsGlass("windows", 11)).toBe(false);
  expect(supportsGlass("linux", 6)).toBe(false);
  expect(supportsGlass("web", 0)).toBe(false);
});

test("the_window_material_follows_the_style", () => {
  for (const os of EVERY_OS) {
    const backdrop = os === "windows" ? "popover" : "none";
    expect(windowAttributes("solid", os)).toEqual({ transparent: false, backdrop });
    for (const material of ["glass", "classic", "transparent"] as const) {
      expect(windowAttributes(material, os)).toEqual({ transparent: os === "macos" || os === "linux", backdrop });
    }
  }
});

test("classic_blurs_with_the_system_material_and_never_with_liquid_glass", () => {
  const classic = ground("#0c0e11", "classic", "macos", 26, true);
  expect(classic.glass).toBe(false);
  expect(classic.macosBackdrop).toEqual({ material: "underWindowBackground", blending: "behindWindow", state: "active" });
  expect(ground("#0c0e11", "classic", "windows", 10, true).fill).toBe(withAlpha("#0c0e11", GROUND_WINDOWS));
});

test("transparent_lets_the_desktop_through_and_blurs_nothing", () => {
  for (const os of ["macos", "windows", "linux"] as OS[]) {
    expect(ground("#0c0e11", "transparent", os, 26, true)).toEqual(plain(withAlpha("#0c0e11", GROUND_CLEAR)));
  }
  for (const os of EVERY_OS) {
    for (const surface of ["popover", "toast", "dialog"] as const) {
      expect(overlay("#1e2023", surface, "transparent", os, 26)).toEqual(plain(withAlpha("#1e2023", OVERLAY_CLEAR)));
    }
  }
});

test("the_shell_root_paints_the_ground_of_its_style", async () => {
  const light = await open("./ui_app.tsx", { platform: "macos", width: 800, height: 600, clock: {}, colorScheme: "light" });
  expect(light.viewStyle("id:shell-root")!.backgroundColor).toBe("#ffffffff");
  await light.press("label:Toggle glass");
  expect(light.viewStyle("id:shell-root")!.backgroundColor).toBe("#ffffffff");
  await light.dispose();

  const dark = await open("./ui_app.tsx", { platform: "macos", width: 800, height: 600, clock: {}, colorScheme: "dark" });
  expect(dark.viewStyle("id:shell-root")!.backgroundColor).toBe("#0a0a0aff");
  await dark.press("label:Toggle glass");
  expect(dark.viewStyle("id:shell-root")!.backgroundColor).toBe(withAlpha("#0a0a0a", GROUND_MAC));
  expect(dark.texts()).toContain("glass on");
  expect(dark.viewStyle("id:painted")!.backgroundColor).toBe(withAlpha("#0a0a0a", GROUND_MAC));
});

test("on_macos_26_the_ground_is_liquid_glass", async () => {
  const app = await open("./ui_app.tsx", {
    platform: "macos", width: 800, height: 600, clock: {}, colorScheme: "dark",
    modules: { nsh: { platform: { name: "macos", os: "macos", version: "26.0", idiom: "desktop", desktop: true, catalyst: false, select: () => undefined } } },
  });
  await app.press("label:Toggle glass");
  const fill = app.viewStyle("id:shell-root")!.backgroundColor!;
  expect(fill).toBe(withAlpha("#0a0a0a", WASH_DARK));
});

test("a_toast_shows_its_message_and_leaves_after_its_timeout", async () => {
  const app = await open("./ui_app.tsx", { platform: "macos", width: 800, height: 600, clock: {} });
  expect(app.shows("text:Saved to disk")).toBe(false);
  await app.press("label:Show toast");
  await app.waitFor("text:Saved to disk");
  expect(app.texts()).not.toContain("Swipe to dismiss");
  await runFor(app, 3000);
  expect(app.shows("text:Saved to disk")).toBe(true);
  await runFor(app, 4000);
  await app.waitFor("text:Saved to disk", { state: "gone" });
});

test("a_toast_action_runs_and_dismisses_the_toast", async () => {
  const app = await open("./ui_app.tsx", { platform: "macos", width: 800, height: 600, clock: {} });
  await app.press("label:Show toast with action");
  await app.waitFor("text:Undo available");
  await app.press("role:button[Undo]");
  expect(app.texts()).toContain("chosen 1");
  await runFor(app, 1000);
  expect(app.shows("text:Undo available")).toBe(false);
});

test("a_button_shows_its_label_and_a_disabled_one_takes_no_presses", async () => {
  const app = await open("./ui_app.tsx", { platform: "macos", width: 800, height: 600, clock: {} });
  expect(app.texts()).toContain("Saved 0 times");
  await app.press("id:save");
  expect(app.texts()).toContain("Saved 1 times");
  await expect(app.press("id:no")).rejects.toMatchObject({ code: "ERR_NSH_TEST_DISABLED" });
  await app.press("id:search");
  expect(app.texts()).toContain("searched 1");
});

test("buttons_keep_brand_geometry_while_icon_chrome_turns_pill_in_dark_glass", async () => {
  const sizes: [Platform, number[], number[]][] = [
    ["macos", [28, 34, 40], [14, 14, 16]],
    ["ios", [40, 46, 52], [14, 16, 18]],
    ["android", [40, 46, 52], [14, 16, 18]],
  ];
  for (const [os, heights, fonts] of sizes) {
    const app = await open("./ui_app.tsx", { platform: os, width: 800, height: 900, clock: {} });
    expect([app.layout("id:btn-secondary")!.height, app.layout("id:save")!.height, app.layout("id:btn-ghost")!.height]).toEqual(heights);
    const label = (id: string, text: string) => app.spanStyle(`id:${id} >> text:${text}`);
    expect([label("btn-secondary", "Secondary").fontSize, label("save", "Saved 0 times").fontSize, label("btn-ghost", "Ghost").fontSize]).toEqual(fonts);
    expect(label("btn-secondary", "Secondary").fontWeight).toBe(500);
    expect(label("save", "Saved 0 times").fontWeight).toBe(500);
    expect(app.viewStyle("id:save")!.cornerRadii).toEqual([8, 8, 8, 8]);
    const search = app.layout("id:search")!;
    expect(search.width).toBe(search.height);
    expect(app.viewStyle("id:search")!.cornerRadii).toEqual([8, 8, 8, 8]);
    await app.setColorScheme("dark");
    await app.press("label:Toggle glass");
    expect(app.viewStyle("id:save")!.cornerRadii).toEqual([8, 8, 8, 8]);
    expect(app.viewStyle("id:search")!.cornerRadii).toEqual(Array(4).fill(search.height / 2));
  }
});

test("each_button_variant_takes_its_tint_and_a_foreground_label_and_glass_only_in_dark", async () => {
  const app = await open("./ui_app.tsx", { platform: "macos", width: 800, height: 900, clock: {}, colorScheme: "light" });
  const fill = (id: string) => app.viewStyle(id)!.backgroundColor ?? null;
  const primary = fill("id:swatch-primary")!;
  const destructive = fill("id:swatch-destructive")!;
  const foreground = app.spanStyle("id:ink-foreground >> text:ink")!.color;
  expect(fill("id:save")).toBe(primary);
  expect(fill("id:btn-danger")).toBe(destructive);
  expect(fill("id:btn-ghost")).toBeNull();
  const light = theme.cssVars.light as Record<string, string>;
  expect(fill("id:btn-secondary")).toBe(light.secondary + "ff");
  expect(fill("id:btn-outline")).toBe(fill("id:swatch-background"));
  expect(app.spanStyle("id:save >> text:Saved 0 times").color).toBe(app.spanStyle("id:ink-on-primary >> text:ink on primary")!.color);
  expect(app.spanStyle("id:btn-secondary >> text:Secondary").color).toBe(light["secondary-foreground"] + "ff");
  expect(app.spanStyle("id:btn-ghost >> text:Ghost").color).toBe(foreground);
  await app.press("label:Toggle glass");
  expect(fill("id:save")).toBe(primary);
  expect(fill("id:btn-secondary")).toBe(light.secondary + "ff");
  await app.setColorScheme("dark");
  expect(fill("id:save")).toBe(withAlpha(fill("id:swatch-primary")!, 0.92));
  expect(fill("id:btn-secondary")).not.toBe(fill("id:btn-outline"));
  expect(fill("id:btn-ghost")).toBeNull();
  expect(fill("id:search")).toBe(withAlpha(fill("id:swatch-background")!, 0.42));
});

test("a_dialog_card_shows_while_open_and_escape_cancels_it", async () => {
  const app = await open("./ui_app.tsx", { platform: "macos", width: 800, height: 600, clock: {} });
  expect(app.shows("id:dialog-card")).toBe(false);
  await app.press("label:Open dialog");
  await app.waitFor("id:dialog-card");
  expect(app.viewStyle("id:dialog-card")!.backgroundColor).toBe("#ffffff" + "ff");
  await app.keyboard.press("escape");
  await app.waitFor("id:dialog-card", { state: "gone" });
});

test("a_desktop_sheet_closes_from_the_system_close_button_on_macos_and_a_drawn_one_elsewhere", async () => {
  const mac = await open("./ui_app.tsx", { platform: "macos", width: 800, height: 600, clock: {} });
  await mac.press("label:Open sheet");
  await mac.waitFor("text:Sheet content");
  expect(mac.nativeProps("id:sheet-close")!.name).toBe("starter.native-button");
  await mac.nativeEvent("id:sheet-close", "press", {});
  await mac.waitFor("text:Sheet content", { state: "gone" });
  const windows = await open("./ui_app.tsx", { platform: "windows", width: 800, height: 600, clock: {} });
  await windows.press("label:Open sheet");
  await windows.waitFor("text:Sheet content");
  expect(windows.accessibility("id:sheet-close")!.role).toBe("button");
  await windows.press("id:sheet-close");
  await windows.waitFor("text:Sheet content", { state: "gone" });
});

test("a_sheet_closes_from_its_back_button", async () => {
  const app = await open("./ui_app.tsx", { platform: "macos", width: 800, height: 600, clock: {} });
  await app.press("label:Open sheet");
  await app.waitFor("text:Sheet content");
  await app.press("label:Close sheet");
  await app.waitFor("text:Sheet content", { state: "gone" });
});

test("a_dropdown_menu_opens_and_its_entry_is_chosen", async () => {
  const app = await open("./ui_app.tsx", { platform: "macos", width: 800, height: 600, clock: {} });
  expect(app.shows("text:Second")).toBe(false);
  await app.press("text:Menu");
  await app.waitFor("text:Second");
  await app.press("text:Second");
  expect(app.texts()).toContain("chosen 2");
  await app.waitFor("text:Second", { state: "gone" });
});

test("the_fonts_the_theme_names_ship_with_the_app", () => {
  const fonts = theme.cssVars.theme as Record<string, string>;
  expect(fonts["font-sans"].split(",")[0]).toBe(FONTS.sans);
  expect(fonts["font-mono"].split(",")[0]).toBe(FONTS.mono);
});

test("scaling an alpha keeps a translucent token translucent", () => {
  expect(withAlpha("#ffffff26", 0.3)).toBe("#ffffff0b");
  expect(withAlpha("#202020", 0.5)).toBe("#20202080");
});

test("dark_menu_veil_stays_above_the_contrast_floor_over_bright_content", () => {
  expect(design.material.menu).toBeGreaterThanOrEqual(0.66);
  expect(design.lens.dark.panel).toBeGreaterThanOrEqual(0.66);
});
