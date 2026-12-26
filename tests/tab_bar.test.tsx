import { expect, open, test, type App } from "nsh/test";
import { FROST, FROST_WITHOUT_BLUR, blursInApp, frostOf } from "../src/ui/Glass";

const PHONE = { width: 390, height: 844 };
const TAB = "id:tab-home";
const BAR = "id:shell-tabbar";
const CLASSIC = { "app.config": '{"schema_version":2,"interface_style":"classic"}' };
const GLASS = { "app.config": '{"schema_version":2,"interface_style":"glass"}' };

function phone(os: "ios" | "android", version: string, storage: Record<string, string>, colorScheme: "dark" | "light" = "dark"): Promise<App> {
  const modules = { nsh: { platform: { name: os, os, version, desktop: false, idiom: "phone", catalyst: false } } };
  return open("..", { clock: { time: 0 }, ...PHONE, platform: os, colorScheme, storage, modules });
}

test("classic_floats_a_translucent_bar_in_dark_and_solid_bar_in_light", async () => {
  for (const [os, version] of [["ios", "26.0"], ["ios", "18.0"], ["android", "36"]] as const) {
    const app = await phone(os, version, CLASSIC, "dark");
    await app.waitFor(TAB);
    const bar = app.layout(BAR);
    const side = os === "ios" ? 21 : 16;
    expect(bar?.x).toBe(side);
    expect(bar?.width).toBe(PHONE.width - side * 2);
    expect((bar?.y ?? 0) + (bar?.height ?? 0)).toBeLessThan(PHONE.height);
    const style = app.viewStyle(BAR);
    const alpha = parseInt((style?.backgroundColor ?? "").slice(7, 9), 16) / 255;
    expect(Math.abs(alpha - FROST)).toBeLessThan(0.01);
    expect(style?.borderWidths).toEqual([1, 1, 1, 1]);
    await app.press("id:tab-forms");
    await app.waitFor("id:forms-scroll");
  }
  const light = await phone("android", "36", GLASS, "light");
  await light.waitFor(TAB);
  const lightStyle = light.viewStyle(BAR);
  const lightAlpha = parseInt((lightStyle?.backgroundColor ?? "").slice(7, 9), 16) / 255;
  expect(lightAlpha).toBe(1);
  expect(lightStyle?.cornerRadii).toEqual([9999, 9999, 9999, 9999]);
});

test("web_glass_keeps_the_phone_tab_bar_transparent_in_light_mode", async () => {
  const app = await open("..", { clock: { time: 0 }, ...PHONE, platform: "web", colorScheme: "light", storage: GLASS });
  await app.waitFor(`${BAR} >> id:web-lens`);
  const style = app.viewStyle(BAR);
  expect(style?.backgroundColor ?? "transparent").toBe("transparent");
  expect(style?.borderWidths ?? [0, 0, 0, 0]).toEqual([0, 0, 0, 0]);
});

test("ios_keeps_the_system_bar_only_where_it_is_real_glass", async () => {
  const real = await phone("ios", "26.0", GLASS);
  await real.waitFor("id:home-scroll");
  expect(real.shows(TAB)).toBe(false);
  const older = await phone("ios", "18.0", GLASS);
  await older.waitFor(TAB);
});

test("what_cannot_blur_is_nearly_opaque", () => {
  expect(blursInApp("android", 30)).toBe(false);
  expect(blursInApp("android", 31)).toBe(true);
  expect(blursInApp("linux", 0)).toBe(false);
  expect(frostOf("#000000", "classic", "ios", 18).backdropFilter).toBe("blur(14px) saturate(1.4)");
  expect(frostOf("#000000", "classic", "android", 30).backdropFilter).toBeUndefined();
  expect(frostOf("#000000", "transparent", "ios", 26).backdropFilter).toBeUndefined();
  expect(frostOf("#000000", "solid", "ios", 26)).toEqual({ backgroundColor: "#000000" });
  expect(FROST_WITHOUT_BLUR).toBeGreaterThan(FROST);
});

test("the_active_tab_tints_its_icon_and_keeps_a_readable_label", async () => {
  const app = await phone("android", "36", CLASSIC);
  await app.waitFor(TAB);
  const active = app.viewStyle(`${TAB}-pill`)?.backgroundColor ?? "";
  const idle = app.viewStyle("id:tab-forms-pill")?.backgroundColor ?? "transparent";
  expect(active.slice(0, 7)).toBe("#f38230");
  expect(idle).not.toBe(active);
  const label = (tab: string, text: string) => app.spanStyle(`id:${tab} >> text:${text}`)?.color;
  expect(label("tab-home", "Home")).toBeDefined();
  expect(label("tab-home", "Home")).toBe(label("tab-forms", "Forms"));
});

test("a_classic_phone_header_lines_its_back_button_up_with_the_page", async () => {
  const app = await phone("android", "36", CLASSIC);
  await app.waitFor(TAB);
  await app.press("id:tab-data");
  await app.waitFor("role:button[Back]");
  expect(app.layout("role:button[Back]")?.x).toBe(0);
  const glass = await phone("android", "36", GLASS);
  await glass.waitFor(TAB);
  await glass.press("id:tab-data");
  await glass.waitFor("role:button[Back]");
  expect(glass.layout("role:button[Back]")?.x).toBe(16);
});

test("a_phone_page_starts_below_its_header", async () => {
  for (const [os, version] of [["ios", "26.0"], ["android", "36"]] as const) {
    for (const look of [CLASSIC, GLASS]) {
      const app = await open("..", { clock: { time: 0 }, ...PHONE, platform: os, storage: look, safeArea: { top: 62, bottom: 34, left: 0, right: 0 }, modules: { nsh: { platform: { name: os, os, version, desktop: false, idiom: "phone", catalyst: false } } } });
      await app.waitFor("id:page-items");
      await app.press("id:page-items");
      await app.waitFor("id:items-row-1");
      const header = app.layout("id:page-header");
      const first = app.layout("id:items-row-1");
      expect(header?.height).toBe(44 + 62);
      expect(first?.y).toBeGreaterThan(44 + 62 + 23);
    }
  }
});
