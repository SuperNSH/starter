import { expect, open, test } from "nsh/test";
import type { App } from "nsh/test";

type Os = "macos" | "ios" | "windows" | "android";

interface Hosted {
  name: string;
  items: unknown;
  selected: unknown;
}

function hosted(app: App, selector: string): Hosted {
  const found = app.nativeProps(selector)!;
  const props = found.props as { items: unknown; selected: unknown };
  return { name: found.name, items: props.items, selected: props.selected };
}

function start(platform: Os, colorScheme: "light" | "dark" = "dark"): Promise<App> {
  return open("./ui_glass_controls_app.tsx", { platform, width: 900, height: 1400, clock: {}, colorScheme });
}

test("the_segmented_control_is_native_on_ios_and_reports_the_option_value", async () => {
  const app = await start("ios");
  const native = hosted(app, "id:seg");
  expect(native.name).toBe("starter.native-segmented");
  expect(native.items).toEqual(["Day", "Week", "Month"]);
  expect(native.selected).toBe(0);
  await app.nativeEvent("id:seg", "change", { index: 1 });
  await app.waitFor("text:range week");
  expect(hosted(app, "id:seg").selected).toBe(1);
  await app.nativeEvent("id:seg", "change", { index: 2 });
  expect(app.shows("text:range week")).toBe(true);
});

test("native_false_draws_the_glass_segmented_control_on_ios", async () => {
  const app = await start("ios");
  expect(app.accessibility("id:seg-drawn")!.role).toBe("tablist");
  await app.press("id:drawn-seg-week");
  await app.waitFor("text:drawn range week");
  expect(app.accessibility("id:drawn-seg-week")!.selected).toBe(true);
  expect(app.layout("id:seg-drawn")!.height).toBe(38);
  expect(app.viewStyle("id:seg-drawn")!.cornerRadii).toEqual([19, 19, 19, 19]);
});

test("the_segmented_control_is_a_drawn_capsule_on_macos_and_android", async () => {
  const mac = await start("macos");
  expect(mac.accessibility("id:seg")!.role).toBe("tablist");
  expect(mac.layout("id:seg")!.height).toBe(32);
  expect(mac.viewStyle("id:seg")!.cornerRadii).toEqual([16, 16, 16, 16]);
  await mac.press("id:seg-week");
  await mac.waitFor("text:range week");
  expect(mac.accessibility("id:seg-week")!.selected).toBe(true);
  expect(mac.accessibility("id:seg-month")!.disabled).toBe(true);
  const android = await start("android");
  expect(android.accessibility("id:seg")!.role).toBe("tablist");
  expect(android.layout("id:seg")!.height).toBe(38);
});

test("the_tab_bar_is_a_glass_capsule_a_step_larger_than_the_segmented_control", async () => {
  const mac = await start("macos");
  expect(mac.layout("id:tabs")!.height).toBe(36);
  expect(mac.viewStyle("id:tabs")!.cornerRadii).toEqual([18, 18, 18, 18]);
  await mac.press("role:tab[Three]");
  await mac.waitFor("text:tab 2");
  expect(mac.accessibility("role:tab[Three]")!.selected).toBe(true);
  const ios = await start("ios");
  expect(ios.layout("id:tabs")!.height).toBe(44);
  expect(ios.accessibility("id:tabs")!.role).toBe("tablist");
});

test("the_select_looks_like_a_text_field_and_picks_on_every_platform", async () => {
  for (const os of ["macos", "ios", "windows", "android"] as const) {
    for (const scheme of ["dark", "light"] as const) {
      const app = await start(os, scheme);
      const field = app.viewStyle("id:name")!;
      const select = app.viewStyle("role:combobox[Plan]")!;
      expect(app.layout("id:plan")!.height).toBe(app.layout("id:name")!.height);
      expect(select.cornerRadii).toEqual(field.cornerRadii);
      expect(select.backgroundColor).toBe(field.backgroundColor);
      expect(app.texts()).toContain("Choose");
      await app.press("id:plan");
      await app.waitFor("text:Pro");
      await app.press("text:Pro");
      await app.waitFor("text:plan pro");
    }
  }
});

test("light_mode_draws_solid_controls_with_small_corners_and_tabs_like_the_segmented_control", async () => {
  const mac = await start("macos", "light");
  expect(mac.accessibility("id:seg")!.role).toBe("tablist");
  expect(mac.layout("id:seg")!.height).toBe(32);
  expect(mac.viewStyle("id:seg")!.cornerRadii).toEqual([10, 10, 10, 10]);
  expect(mac.viewStyle("id:tabs")!.cornerRadii).toEqual([10, 10, 10, 10]);
  expect(mac.viewStyle("id:tabs")!.backgroundColor).toBe(mac.viewStyle("id:seg")!.backgroundColor);
  expect(mac.viewStyle("role:combobox[Drawn plan]")!.cornerRadii).toEqual([8, 8, 8, 8]);
  await mac.press("role:tab[Three]");
  await mac.waitFor("text:tab 2");
});

test("text_fields_are_roomy_rounded_frames_and_bigger_on_touch", async () => {
  const mac = await start("macos");
  expect(mac.layout("id:name")!.height).toBe(36);
  expect(mac.viewStyle("id:name")!.cornerRadii).toEqual([8, 8, 8, 8]);
  expect(mac.layout("id:notes")!.height).toBeGreaterThanOrEqual(96);
  await mac.type("id:find", "glass");
  await mac.waitFor("text:query glass");
  const ios = await start("ios");
  expect(ios.layout("id:name")!.height).toBe(48);
  const android = await start("android");
  expect(android.layout("id:name")!.height).toBe(48);
});
