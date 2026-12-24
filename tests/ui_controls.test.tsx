import { expect, open, test } from "nsh/test";
import type { App } from "nsh/test";

async function start(options: { platform?: "macos" | "ios" | "windows" | "android" | "web"; width?: number; height?: number } = {}): Promise<App> {
  return open("./ui_controls_app.tsx", {
    platform: options.platform ?? "macos",
    width: options.width ?? 900,
    height: options.height ?? 2400,
    clock: {},
  });
}

test("a_switch_row_reports_the_new_value", async () => {
  const app = await start({ platform: "windows" });
  expect(app.texts()).toContain("wifi on");
  expect(app.accessibility("id:switch-wifi")!.checked).toBe("true");
  await app.press("id:switch-wifi");
  expect(app.texts()).toContain("wifi off");
  expect(app.accessibility("id:switch-wifi")!.checked).toBe("false");
});

test("the_drawn_switch_track_takes_the_primary_colour_when_on", async () => {
  const app = await start({ platform: "windows" });
  const on = app.viewStyle("id:switch-track")!.backgroundColor;
  await app.press("id:switch-wifi");
  const off = app.viewStyle("id:switch-track")!.backgroundColor;
  expect(on).toBe(app.viewStyle("id:primary-swatch")!.backgroundColor);
  expect(off).not.toBe(on);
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
  const app = await start({ platform: "windows" });
  expect(app.accessibility("role:radio[pro]")!.checked).toBe("false");
  await app.press("role:radio[pro]");
  expect(app.accessibility("role:radio[pro]")!.checked).toBe("true");
  expect(app.accessibility("role:radio[free]")!.checked).toBe("false");
});

test("a_slider_follows_a_drag_of_its_thumb", async () => {
  const app = await start();
  expect(app.texts()).toContain("20");
  const thumb = app.layout("role:adjustable[Volume drawn]")!;
  await app.drag("role:adjustable[Volume drawn]", { x: thumb.width + 200, y: 0 });
  expect(Number(app.accessibility("role:adjustable[Volume drawn]")!.value)).toBeGreaterThan(20);
});

const WHITE = "#ffffffff";

function nativeName(app: App, selector: string): string | null {
  try {
    return app.nativeProps(selector)?.name ?? null;
  } catch {
    return null;
  }
}

test("each_control_is_native_only_where_the_mix_table_says", async () => {
  for (const os of ["ios", "macos"] as const) {
    const apple = await start({ platform: os });
    expect(nativeName(apple, "id:switch-wifi")).toBe("starter.native-switch");
    expect(nativeName(apple, "id:check-terms")).toBeNull();
    expect(nativeName(apple, "id:slider")).toBe("starter.kit-slider");
    expect(nativeName(apple, "id:plan")).toBeNull();
  }
  for (const os of ["windows", "android", "web"] as const) {
    const drawn = await start({ platform: os });
    expect(nativeName(drawn, "id:switch-wifi")).toBeNull();
    expect(nativeName(drawn, "id:check-terms")).toBeNull();
    expect(nativeName(drawn, "id:slider")).toBeNull();
    expect(nativeName(drawn, "id:plan")).toBe(os === "android" ? "starter.kit-radio" : null);
  }
});

test("native_false_draws_the_control_even_where_the_table_picks_native", async () => {
  for (const os of ["ios", "macos"] as const) {
    const app = await start({ platform: os });
    expect(nativeName(app, "id:switch-drawn")).toBeNull();
    expect(nativeName(app, "id:check-drawn")).toBeNull();
    expect(nativeName(app, "id:slider-drawn")).toBeNull();
    expect(app.accessibility("id:switch-drawn")!.role).toBe("switch");
    expect(app.accessibility("id:check-drawn")!.role).toBe("checkbox");
  }
});

test("a_native_control_takes_the_primary_tint_and_reports_back", async () => {
  const app = await start({ platform: "ios" });
  const primary = app.viewStyle("id:primary-swatch")!.backgroundColor!;
  const wifi = app.nativeProps("id:switch-wifi")!.props as { tint: number[] };
  expect(wifi.tint.map((unit) => Math.round(unit * 255))).toEqual([1, 3, 5].map((at) => parseInt(primary.slice(at, at + 2), 16)));
  await app.press("id:check-terms");
  expect(app.accessibility("id:check-drawn")!.checked).toBe("true");
  await app.nativeEvent("id:slider", "change", { value: 63.6 });
  expect(app.texts()).toContain("64");
  expect(Number(app.accessibility("role:adjustable[Volume drawn]")!.value)).toBe(64);
  const ios = await start({ platform: "ios" });
  await ios.nativeEvent("id:switch-wifi", "change", { on: false });
  expect(ios.texts()).toContain("wifi off");
});

test("the_drawn_switch_is_shaped_like_ios_and_bigger_on_touch", async () => {
  const desk = await start();
  expect(desk.layout("id:switch-track")!.width).toBe(40);
  expect(desk.layout("id:switch-track")!.height).toBe(24);
  expect(desk.viewStyle("id:switch-track")!.cornerRadii).toEqual([12, 12, 12, 12]);
  expect(desk.viewStyle("id:switch-thumb")!.backgroundColor).toBe(WHITE);
  expect(desk.layout("id:switch-thumb")!.width).toBe(20);
  const phone = await start({ platform: "android" });
  expect(phone.layout("id:switch-track")!.width).toBe(51);
  expect(phone.layout("id:switch-track")!.height).toBe(31);
  expect(phone.layout("id:switch-thumb")!.width).toBe(27);
  expect(phone.viewStyle("id:switch-thumb")!.cornerRadii).toEqual([13.5, 13.5, 13.5, 13.5]);
});

test("the_drawn_checkbox_fills_with_primary_when_checked", async () => {
  const app = await start({ platform: "android" });
  const primary = app.viewStyle("id:primary-swatch")!.backgroundColor;
  expect(app.viewStyle("id:check-box")!.backgroundColor ?? null).toBeNull();
  expect(app.viewStyle("id:check-box")!.borderWidths).toEqual([2, 2, 2, 2]);
  await app.press("id:check-terms");
  expect(app.accessibility("id:check-terms")!.checked).toBe("true");
  expect(app.viewStyle("id:check-box")!.backgroundColor).toBe(primary);
  expect(app.viewStyle("id:check-box")!.cornerRadii).toEqual([4, 4, 4, 4]);
  expect(app.shows("id:check-mark")).toBe(true);
});

test("the_drawn_slider_has_a_round_white_thumb", async () => {
  const desk = await start();
  expect(desk.layout("id:slider-thumb")!.width).toBe(24);
  expect(desk.viewStyle("id:slider-thumb")!.backgroundColor).toBe(WHITE);
  expect(desk.viewStyle("id:slider-thumb")!.cornerRadii).toEqual([12, 12, 12, 12]);
  const phone = await start({ platform: "android" });
  expect(phone.layout("id:slider-thumb")!.width).toBe(28);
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

test("a_drawn_select_field_chooses_an_item_and_shows_its_title", async () => {
  const app = await start({ platform: "windows" });
  expect(app.texts()).toContain("Choose");
  expect(app.shows("text:Blue")).toBe(false);
  await app.press("id:color");
  await app.waitFor("text:Blue");
  await app.press("text:Blue");
  await app.waitFor("text:blue");
  await app.waitFor("role:option", { state: "gone" });
  expect(app.count("text:Blue")).toBe(1);
});

test("a_number_field_steps_with_its_buttons", async () => {
  const app = await start();
  expect(app.texts()).toContain("age none");
  await app.press("role:button[Increase]");
  expect(app.texts()).toContain("age 1");
  await app.press("role:button[Decrease]");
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
  expect(app.viewStyle("id:badge-success")!.backgroundColor).toBe("#017b37ff");
  expect(app.viewStyle("id:badge-success")!.cornerRadii).toEqual([4, 4, 4, 4]);
  expect(app.accessibility("role:button[Home]")!.selected).toBe(true);
});

test("every_radio_keeps_a_ring_around_its_dot", async () => {
  const app = await start({ platform: "windows" });
  for (const name of ["free", "pro"]) {
    const ring = app.layout(`role:radio[${name}] >> id:radio-mark`);
    expect(ring?.width).toBe(18);
    expect(ring?.height).toBe(18);
  }
});

test("a_native_switch_sits_level_with_its_label", async () => {
  for (const os of ["macos", "ios"] as const) {
    const app = await start({ platform: os });
    const middle = (selector: string) => {
      const at = app.layout(selector);
      return (at?.y ?? NaN) + (at?.height ?? NaN) / 2;
    };
    expect(Math.abs(middle("id:switch-wifi") - middle("text:Wi-Fi"))).toBeLessThan(1);
  }
});
