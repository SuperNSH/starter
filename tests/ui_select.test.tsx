import { expect, open, test } from "nsh/test";
import type { App, Platform } from "nsh/test";
import { chooseFromSystemMenu, systemMenu } from "./system_menu";

const PHONE = { width: 390, height: 844 };
const NEAR_FIELD = 120;

function start(platform: Platform): Promise<App> {
  return open("./ui_select_app.tsx", { platform, clock: {}, colorScheme: "dark", ...PHONE });
}

function besideField(app: App, field: string, row: string): number {
  const at = app.layout(field)!;
  const shown = app.layout(row)!;
  return Math.max(shown.y - (at.y + at.height), at.y - (shown.y + shown.height));
}

test("ios_opens_the_system_menu_with_the_chosen_item_checked", async () => {
  const app = await start("ios");
  const menu = systemMenu(app, "Plan");
  expect(menu.label).toBe("Plan, Pro");
  expect(menu.sections.length).toBe(1);
  expect(menu.sections[0].items.map((item) => [item.label, item.checked, item.disabled ?? false])).toEqual([
    ["Free", false, false],
    ["Pro", true, false],
    ["Team", false, true],
  ]);
  await chooseFromSystemMenu(app, "Plan", "Free");
  await app.waitFor("text:/^plan free/");
  expect(systemMenu(app, "Plan").label).toBe("Plan, Free");
});

test("the_ios_menu_keeps_its_sections_and_says_when_it_is_off", async () => {
  const app = await start("ios");
  expect(systemMenu(app, "Food").sections.map((section) => [section.label, section.items.length])).toEqual([
    ["Fruit", 2],
    ["Vegetables", 1],
  ]);
  expect(systemMenu(app, "Food").label).toBe("Food, Pick one");
  expect(systemMenu(app, "Food").disabled).toBe(false);
  expect(systemMenu(app, "Off").disabled).toBe(true);
});

test("macos_opens_the_system_menu_with_the_chosen_item_checked", async () => {
  const app = await start("macos");
  await app.press("role:combobox[Plan]");
  expect(app.menu()).toEqual([
    { label: "Free", disabled: false, checked: false },
    { label: "Pro", disabled: false, checked: true },
    { label: "Team", disabled: true, checked: false },
  ]);
  await app.chooseMenuItem("Free");
  await app.waitFor("text:/^plan free/");
  expect(app.menu()).toBe(null);
  expect(app.accessibility("role:combobox[Plan]")!.value).toBe("Free");
});

test("the_macos_menu_opens_from_the_arrow_keys_and_closes_unchanged", async () => {
  for (const key of ["ArrowDown", "ArrowUp", "Enter", "Space"]) {
    const app = await start("macos");
    await app.keyboard.press("Tab");
    await app.keyboard.press(key);
    expect(app.menu()?.map((item) => item.label)).toEqual(["Free", "Pro", "Team"]);
    expect(app.accessibility("role:combobox[Plan]")!.expanded).toBe(true);
    await app.closeMenu();
    expect(app.accessibility("role:combobox[Plan]")!.expanded).toBe(false);
    expect(app.shows("text:/^plan pro/")).toBe(true);
  }
});

test("a_macos_select_that_is_off_opens_nothing", async () => {
  const app = await start("macos");
  await expect(app.press("role:combobox[Off]")).rejects.toThrow();
  expect(app.menu()).toBe(null);
});

test("the_macos_menu_titles_its_sections", async () => {
  const app = await start("macos");
  await app.press("role:combobox[Food]");
  expect(app.menu()?.map((item) => [item.label, item.disabled])).toEqual([
    ["Fruit", true],
    ["Apple", false],
    ["Kiwi", false],
    ["Vegetables", true],
    ["Leek", false],
  ]);
});

test("a_searchable_select_keeps_the_drawn_list_that_can_search", async () => {
  for (const platform of ["ios", "macos"] as const) {
    const app = await start(platform);
    await app.press("role:combobox[Searched]");
    await app.waitFor("role:option[Kiwi]");
    expect(app.menu()).toBe(null);
  }
});

test("nothing_is_chosen_from_a_bottom_sheet_on_a_phone", async () => {
  const dropdowns = [
    { field: "id:drawn", row: "role:option[Free]" },
    { field: "id:drawn-food", row: "text:Fruit" },
    { field: "id:searched", row: "role:option[Apple]" },
    { field: "id:tags", row: "role:option[Apple]" },
    { field: "id:birth", row: "id:birth-calendar" },
    { field: "role:button[Actions]", row: "role:menuitem[Rename]" },
  ];
  for (const platform of ["ios", "android"] as const) {
    for (const { field, row } of dropdowns) {
      if (platform === "ios" && field === "id:birth") continue;
      const app = await start(platform);
      await app.press(field);
      await app.waitFor(row);
      const gap = besideField(app, field, row);
      if (gap < 0 || gap > NEAR_FIELD) throw new Error(`${platform}: ${row} opened ${gap} points from ${field}`);
    }
  }
});

test("drawn_menus_keep_the_brand_overlay_radius_and_its_inner_radius_on_every_platform", async () => {
  const overlay = [14, 14, 14, 14];
  const overlayInner = [10, 10, 10, 10];
  for (const platform of ["ios", "android", "macos", "windows", "linux", "web"] as const) {
    const app = await start(platform);
    await app.press("role:button[Actions]");
    await app.waitFor("role:menuitem[Rename]");
    expect(app.viewStyle("role:menu")!.cornerRadii).toEqual(overlay);
    expect(app.viewStyle("role:menuitem[Rename]")!.cornerRadii).toEqual(overlayInner);
    await app.press("role:menuitem[Rename]");
    await app.press("id:drawn");
    await app.waitFor("role:option[Free]");
    expect(app.viewStyle("role:option[Free]")!.cornerRadii).toEqual(overlayInner);
  }
});

test("android_and_windows_choose_from_the_drawn_menu", async () => {
  for (const platform of ["android", "windows"] as const) {
    const app = await start(platform);
    await app.press("id:plan");
    await app.press("role:option[Free]");
    await app.waitFor("text:/^plan free/");
  }
});
