import { expect, open, test } from "nsh/test";
import type { App } from "nsh/test";

async function start(options: { platform?: "macos" | "ios"; width?: number; height?: number } = {}): Promise<App> {
  return open("./ui_controls_app.tsx", {
    platform: options.platform ?? "macos",
    width: options.width ?? 900,
    height: options.height ?? 2400,
    clock: {},
  });
}

test("a_switch_row_reports_the_new_value", async () => {
  const app = await start();
  expect(app.texts()).toContain("wifi on");
  expect(app.accessibility("id:switch-wifi")!.checked).toBe("true");
  await app.press("id:switch-wifi");
  expect(app.texts()).toContain("wifi off");
  expect(app.accessibility("id:switch-wifi")!.checked).toBe("false");
});

test("a_checkbox_row_and_its_tri_state_follow_presses", async () => {
  const app = await start();
  expect(app.accessibility("id:check-terms")!.checked).toBe("false");
  await app.press("id:check-terms");
  expect(app.accessibility("id:check-terms")!.checked).toBe("true");
  expect(app.accessibility("id:check-all")!.checked).toBe("false");
  await app.press("id:check-all");
  expect(app.accessibility("id:check-all")!.checked).toBe("true");
  await app.press("id:check-all");
  expect(app.accessibility("id:check-all")!.checked).toBe("false");
  await app.press("id:pick-three");
  expect(app.accessibility("id:check-all")!.checked).toBe("true");
  await app.press("id:check-all");
  expect(app.texts()).toContain("0");
  await app.press("id:pick-one");
  expect(app.accessibility("id:check-all")!.checked).toBe("mixed");
});

test("a_radio_group_takes_the_choice", async () => {
  const app = await start();
  expect(app.accessibility("role:radio[pro]")!.checked).toBe("false");
  await app.press("role:radio[pro]");
  expect(app.accessibility("role:radio[pro]")!.checked).toBe("true");
  expect(app.accessibility("role:radio[free]")!.checked).toBe("false");
});

test("a_slider_follows_a_drag_of_its_thumb", async () => {
  const app = await start();
  expect(app.texts()).toContain("20");
  const thumb = app.layout("role:adjustable[Volume]")!;
  await app.drag("role:adjustable[Volume]", { x: thumb.width + 200, y: 0 });
  expect(Number(app.accessibility("role:adjustable[Volume]")!.value)).toBeGreaterThan(20);
});

test("a_tab_bar_selects_the_pressed_tab", async () => {
  const app = await start();
  expect(app.accessibility("role:tab[Two]")!.selected).toBe(false);
  await app.press("role:tab[Two]");
  expect(app.accessibility("role:tab[Two]")!.selected).toBe(true);
  expect(app.accessibility("role:tab[One]")!.selected).toBe(false);
});

test("a_toggle_control_flips_its_pressed_state", async () => {
  const app = await start();
  expect(app.accessibility("id:bold")!.pressed).toBe("false");
  await app.press("id:bold");
  expect(app.accessibility("id:bold")!.pressed).toBe("true");
});

test("a_text_field_passes_its_text_to_on_change", async () => {
  const app = await start();
  expect(app.texts()).toContain("mirror ");
  await app.type("id:name", "Ada");
  expect(app.value("id:name")).toBe("Ada");
  await app.waitFor("text:mirror Ada");
});

test("a_select_field_chooses_an_item_and_shows_its_title", async () => {
  const app = await start();
  expect(app.texts()).toContain("Choose");
  expect(app.shows("text:Blue")).toBe(false);
  await app.press("id:color");
  await app.waitFor("text:Blue");
  await app.press("text:Blue");
  await app.waitFor("text:blue");
  expect(app.count("text:Blue")).toBe(1);
});

test("a_number_field_steps_with_its_buttons", async () => {
  const app = await start();
  expect(app.texts()).toContain("age none");
  await app.press("text:+");
  expect(app.texts()).toContain("age 1");
  await app.press("text:−");
  expect(app.texts()).toContain("age 0");
});

test("a_pagination_moves_the_page", async () => {
  const app = await start();
  expect(app.texts()).toContain("1");
  await app.press("text:3");
  await app.waitFor("text:page 3");
  expect(app.texts()).toContain("…");
});

test("a_tree_selects_and_collapses_its_items", async () => {
  const app = await start();
  expect(app.texts()).toContain("a.ts");
  await app.press("text:b.ts");
  await app.waitFor("text:file b.ts");
  await app.press("text:src");
  await app.waitFor("text:a.ts", { state: "gone" });
});

test("a_carousel_moves_with_its_arrows", async () => {
  const app = await start();
  expect(app.layout("id:slide-1")!.x).toBeGreaterThan(900);
  await app.press("label:Next");
  await app.waitUntil(() => (app.layout("id:slide-1")?.x ?? 9999) < 900);
  expect(app.layout("id:slide-0")!.x).toBeLessThan(0);
});

test("an_accordion_opens_the_pressed_item_and_closes_the_other", async () => {
  const app = await start();
  expect(app.texts()).toContain("Answer one");
  expect(app.shows("text:Answer two")).toBe(false);
  await app.press("text:Second");
  await app.waitFor("text:Answer two");
  await app.waitFor("text:Answer one", { state: "gone" });
});

test("a_collapsible_section_reveals_its_content", async () => {
  const app = await start();
  expect(app.shows("text:Hidden content")).toBe(false);
  await app.press("text:More");
  await app.waitFor("text:Hidden content");
  await app.press("text:More");
  await app.waitFor("text:Hidden content", { state: "gone" });
});

test("a_link_opens_its_url", async () => {
  const app = await start();
  await app.press("id:link");
  expect(app.openedUrls()).toContain("https://example.com");
});

test("a_checkable_menu_entry_flips_its_mark_and_keeps_the_menu_open", async () => {
  const app = await start();
  expect(app.texts()).toContain("snap off");
  await app.press("text:Edit");
  await app.waitFor("text:Snap");
  expect(app.accessibility("role:menuitemcheckbox")!.checked).toBe("false");
  await app.press("text:Snap");
  expect(app.texts()).toContain("snap on");
  expect(app.shows("text:Snap")).toBe(true);
  expect(app.accessibility("role:menuitemcheckbox")!.checked).toBe("true");
});

test("a_badge_and_a_nav_row_take_their_look_from_the_theme", async () => {
  const app = await start();
  expect(app.viewStyle("id:badge-success")!.backgroundColor).toBe("#16a34aff");
  expect(app.viewStyle("id:badge-success")!.cornerRadii).toEqual([9999, 9999, 9999, 9999]);
  expect(app.accessibility("role:button[Home]")!.selected).toBe(true);
});
