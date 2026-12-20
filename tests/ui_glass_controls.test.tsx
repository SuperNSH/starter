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

function start(platform: Os): Promise<App> {
  return open("./ui_glass_controls_app.tsx", { platform, width: 900, height: 1400, clock: {} });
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

test("the_select_is_a_native_popup_on_macos_headed_by_its_placeholder_until_a_choice", async () => {
  const app = await start("macos");
  expect(app.texts()).not.toContain("Choose");
  const popup = hosted(app, "id:plan");
  expect(popup.name).toBe("starter.kit-popup");
  expect(popup.items).toEqual(["Choose", "Free", "Pro"]);
  expect(popup.selected).toBe(0);
  await app.nativeEvent("id:plan", "change", { index: 0 });
  expect(app.shows("text:plan none")).toBe(true);
  await app.nativeEvent("id:plan", "change", { index: 2 });
  await app.waitFor("text:plan pro");
  expect(hosted(app, "id:plan").items).toEqual(["Free", "Pro"]);
  expect(hosted(app, "id:plan").selected).toBe(1);
  expect(app.accessibility("role:combobox[Plan]")).not.toBeNull();
});

test("the_select_is_native_on_ios_too", async () => {
  const app = await start("ios");
  expect(hosted(app, "id:plan").name).toBe("starter.kit-popup");
});

test("native_false_and_other_platforms_draw_the_glass_select", async () => {
  const mac = await start("macos");
  expect(mac.layout("id:plan-drawn")!.height).toBe(34);
  expect(mac.viewStyle("role:combobox[Drawn plan]")!.cornerRadii).toEqual([12, 12, 12, 12]);
  await mac.press("id:plan-drawn");
  await mac.waitFor("text:Pro");
  await mac.press("text:Pro");
  await mac.waitFor("text:drawn plan pro");
  const windows = await start("windows");
  expect(windows.texts()).toContain("Choose");
  await windows.press("id:plan");
  await windows.waitFor("text:Free");
  await windows.press("text:Free");
  await windows.waitFor("text:plan free");
  const android = await start("android");
  expect(android.layout("id:plan")!.height).toBe(44);
});

test("text_fields_are_roomy_rounded_glass_and_bigger_on_touch", async () => {
  const mac = await start("macos");
  expect(mac.layout("id:name")!.height).toBe(36);
  expect(mac.viewStyle("id:name")!.cornerRadii).toEqual([12, 12, 12, 12]);
  expect(mac.layout("id:notes")!.height).toBeGreaterThanOrEqual(96);
  await mac.type("id:find", "glass");
  await mac.waitFor("text:query glass");
  const ios = await start("ios");
  expect(ios.layout("id:name")!.height).toBe(48);
  const android = await start("android");
  expect(android.layout("id:name")!.height).toBe(48);
});
