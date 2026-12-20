import { expect, open, test } from "nsh/test";

const SCENE = "./native_controls_app.tsx";
const OPTIONS = { platform: "macos", width: 1000, height: 1600, clock: { time: 0 } } as const;

async function sized(app: { layout(selector: string): { width: number; height: number } | null }, selector: string) {
  const box = app.layout(selector);
  expect(box).not.toBeNull();
  expect(box!.width).toBeGreaterThan(0);
  expect(box!.height).toBeGreaterThan(0);
}

test("the_native_switch_registers_a_switch_named_by_its_label_and_checked_state", async () => {
  const app = await open(SCENE, OPTIONS);
  await app.waitFor("text:wifi: true");
  expect(app.count("role:switch[Wi-Fi]")).toBe(1);
  expect(app.nativeProps("role:switch[Wi-Fi]")?.name).toBe("starter.native-switch");
  expect(app.accessibility("role:switch[Wi-Fi]")?.checked).toBe("true");
  await sized(app, "role:switch[Wi-Fi]");
});

test("the_native_switch_press_toggles_it_and_reports_onChange", async () => {
  const app = await open(SCENE, OPTIONS);
  await app.waitFor("text:wifi: true");
  await app.press("role:switch[Wi-Fi]");
  await app.waitFor("text:wifi: false");
  expect(app.accessibility("role:switch[Wi-Fi]")?.checked).toBe("false");
});

test("the_native_checkbox_is_a_checkbox_named_by_its_title_and_a_press_toggles_it", async () => {
  const app = await open(SCENE, OPTIONS);
  await app.waitFor("text:notify: false");
  expect(app.count("role:checkbox[Notify]")).toBe(1);
  await sized(app, "role:checkbox[Notify]");
  expect(app.accessibility("role:checkbox[Notify]")?.checked).toBe("false");
  await app.press("role:checkbox[Notify]");
  await app.waitFor("text:notify: true");
  expect(app.accessibility("role:checkbox[Notify]")?.checked).toBe("true");
});

test("the_native_radio_group_is_a_radiogroup_and_a_choice_reports_onChange", async () => {
  const app = await open(SCENE, OPTIONS);
  await app.waitFor("text:size: 0");
  expect(app.count("role:radiogroup[Size]")).toBe(1);
  await sized(app, "role:radiogroup[Size]");
  await app.nativeEvent("role:radiogroup[Size]", "change", { index: 1 });
  await app.waitFor("text:size: 1");
});

test("the_native_segmented_control_is_a_radiogroup_and_a_choice_reports_onChange", async () => {
  const app = await open(SCENE, OPTIONS);
  await app.waitFor("text:range: 0");
  expect(app.count("role:radiogroup[Range]")).toBe(1);
  await sized(app, "role:radiogroup[Range]");
  await app.nativeEvent("role:radiogroup[Range]", "change", { index: 1 });
  await app.waitFor("text:range: 1");
});

test("the_native_popup_is_a_combobox_and_a_choice_reports_onChange", async () => {
  const app = await open(SCENE, OPTIONS);
  await app.waitFor("text:colour: 0");
  expect(app.count("role:combobox[Colour]")).toBe(1);
  await sized(app, "role:combobox[Colour]");
  await app.nativeEvent("role:combobox[Colour]", "change", { index: 1 });
  await app.waitFor("text:colour: 1");
});

test("the_native_popup_is_at_least_32_points_tall_on_macos", async () => {
  const app = await open(SCENE, OPTIONS);
  await app.waitFor("text:colour: 0");
  expect(app.layout("role:combobox[Colour]")!.height).toBeGreaterThanOrEqual(32);
});

test("the_native_popup_takes_the_width_its_style_gives_it", async () => {
  const app = await open(SCENE, OPTIONS);
  await app.waitFor("text:colour: 0");
  expect(app.layout("role:combobox[Wide colour]")!.width).toBe(320);
  expect(app.layout("role:combobox[Colour]")!.width).toBeLessThan(320);
});

test("the_native_tabs_are_a_tablist_and_a_tab_reports_onChange", async () => {
  const app = await open(SCENE, OPTIONS);
  await app.waitFor("text:view: 0");
  expect(app.count("role:tablist[Views]")).toBe(1);
  await sized(app, "role:tablist[Views]");
  await app.nativeEvent("role:tablist[Views]", "change", { index: 1 });
  await app.waitFor("text:view: 1");
});

test("the_native_stepper_is_a_spinbutton_and_a_step_reports_onChange", async () => {
  const app = await open(SCENE, OPTIONS);
  await app.waitFor("text:count: 2");
  expect(app.count("role:spinbutton[Count]")).toBe(1);
  await sized(app, "role:spinbutton[Count]");
  await app.nativeEvent("role:spinbutton[Count]", "change", { value: 4 });
  await app.waitFor("text:count: 4");
});

test("the_native_slider_is_adjustable_and_a_move_reports_onChange", async () => {
  const app = await open(SCENE, OPTIONS);
  await app.waitFor("text:volume: 0.25");
  expect(app.count("role:adjustable[Volume]")).toBe(1);
  await sized(app, "role:adjustable[Volume]");
  await app.nativeEvent("role:adjustable[Volume]", "change", { value: 0.5 });
  await app.waitFor("text:volume: 0.5");
});

test("the_native_progress_bar_is_a_progressbar_with_a_size", async () => {
  const app = await open(SCENE, OPTIONS);
  expect(app.count("role:progressbar[Upload]")).toBe(1);
  await sized(app, "role:progressbar[Upload]");
});

test("the_native_date_picker_is_named_by_its_label_and_a_pick_reports_onChange", async () => {
  const app = await open(SCENE, OPTIONS);
  await app.waitFor("text:due: 0");
  expect(app.count("role:textbox[Due]")).toBe(1);
  await sized(app, "role:textbox[Due]");
  await app.nativeEvent("role:textbox[Due]", "change", { value: 1772366400 });
  await app.waitFor("text:due: 1772366400000");
});

test("the_native_color_well_is_a_button_and_a_pick_reports_onChange", async () => {
  const app = await open(SCENE, OPTIONS);
  expect(app.count("role:button[Accent]")).toBe(1);
  await sized(app, "role:button[Accent]");
  await app.nativeEvent("role:button[Accent]", "change", { rgb: [1, 0, 0] });
  await app.waitFor("text:accent: #ff0000ff");
});

test("the_native_text_field_is_a_textbox_and_an_edit_reports_onChange", async () => {
  const app = await open(SCENE, OPTIONS);
  expect(app.count("role:textbox[Name]")).toBe(1);
  await sized(app, "role:textbox[Name]");
  await app.nativeEvent("role:textbox[Name]", "change", { text: "Ada" });
  await app.waitFor("text:name: Ada");
});

test("the_native_search_field_is_a_search_and_an_edit_reports_onChange", async () => {
  const app = await open(SCENE, OPTIONS);
  expect(app.count("role:search[Find]")).toBe(1);
  await sized(app, "role:search[Find]");
  await app.nativeEvent("role:search[Find]", "change", { text: "query" });
  await app.waitFor("text:find: query");
});

test("the_native_glass_button_is_a_button_named_by_its_title_and_a_press_reports_onPress", async () => {
  const app = await open(SCENE, OPTIONS);
  await app.waitFor("text:saved: 0");
  expect(app.count("role:button[Save]")).toBe(1);
  await sized(app, "role:button[Save]");
  await app.press("role:button[Save]");
  await app.waitFor("text:saved: 1");
});

test("the_native_icon_button_is_a_button_named_by_its_text_and_a_press_reports_onPress", async () => {
  const app = await open(SCENE, OPTIONS);
  await app.waitFor("text:sidebar: 0");
  expect(app.count("role:button[Sidebar]")).toBe(1);
  await sized(app, "role:button[Sidebar]");
  await app.press("role:button[Sidebar]");
  await app.waitFor("text:sidebar: 1");
});

test("the_native_glass_bar_is_a_toolbar_and_a_button_press_reports_onChange", async () => {
  const app = await open(SCENE, OPTIONS);
  expect(app.count("role:toolbar[Actions]")).toBe(1);
  await sized(app, "role:toolbar[Actions]");
  await app.nativeEvent("role:toolbar[Actions]", "change", { index: 1 });
  await app.waitFor("text:action: 1");
});
