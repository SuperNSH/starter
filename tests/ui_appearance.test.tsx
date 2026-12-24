import { expect, open, test } from "nsh/test";
import { ground } from "../src/ui/Glass";

const MACOS_26 = { name: "macos", os: "macos", version: "26.0", idiom: "desktop", desktop: true, catalyst: false, select: () => undefined };
const OPEN = { platform: "macos", width: 900, height: 900, clock: {}, modules: { nsh: { platform: MACOS_26 } } } as const;

test("the_glass_ground_drops_its_tint_when_tint_is_off", () => {
  const on = ground("#0a0a0a", "glass", "macos", 26, true, true);
  const off = ground("#0a0a0a", "glass", "macos", 26, true, false);
  expect(on.tint).not.toBeNull();
  expect(off.tint).toBeNull();
  expect(off.fill).toBe(on.fill);
  expect(off.glass).toBe(true);
  const light = ground("#ffffff", "glass", "macos", 26, false, true);
  expect(light.glass).toBe(false);
  expect(light.tint).toBeNull();
});

test("the_tint_layer_is_drawn_only_while_tint_is_on", async () => {
  const app = await open("./ui_appearance_app.tsx", { ...OPEN, colorScheme: "dark" });
  expect(app.count("id:shell-tint")).toBe(1);
  await app.press("id:settings-tint");
  await app.waitFor("text:tint off");
  expect(app.count("id:shell-tint")).toBe(0);
});

test("a_tile_is_a_radio_that_reports_its_checked_state", async () => {
  const app = await open("./ui_appearance_app.tsx", OPEN);
  expect(app.accessibility("id:settings-scheme-dark")!.role).toBe("radio");
  expect(app.accessibility("id:settings-scheme-auto")!.checked).toBe("true");
  expect(app.accessibility("id:settings-scheme-dark")!.checked).toBe("false");
  await app.press("id:settings-scheme-dark");
  await app.waitFor("text:scheme dark");
  expect(app.accessibility("id:settings-scheme-dark")!.checked).toBe("true");
  expect(app.accessibility("id:settings-scheme-auto")!.checked).toBe("false");
});

test("a_tile_group_is_a_labelled_radio_group", async () => {
  const app = await open("./ui_appearance_app.tsx", OPEN);
  const group = app.accessibility("id:scheme-group")!;
  expect(group.role).toBe("radiogroup");
  expect(group.label).toBe("Color scheme");
});

test("a_disabled_tile_takes_no_press", async () => {
  const app = await open("./ui_appearance_app.tsx", OPEN);
  expect(app.accessibility("id:settings-style-glass")!.disabled).toBe(true);
  let refused = "";
  try {
    await app.press("id:settings-style-glass");
  } catch (error) {
    refused = String(error);
  }
  expect(refused.includes("is disabled")).toBe(true);
  expect(app.shows("text:style classic")).toBe(true);
});

test("the_art_fills_its_tile", async () => {
  const app = await open("./ui_appearance_app.tsx", OPEN);
  expect(app.layout("id:art-auto")!.height).toBe(58);
  expect(app.layout("id:art-pane")!.height).toBe(58);
});

test("swatches_draw_one_chip_per_colour", async () => {
  const app = await open("./ui_appearance_app.tsx", OPEN);
  expect(app.count("id:swatch-chip")).toBe(3);
});

test("a_segmented_control_selects_the_option_its_test_id_names", async () => {
  const app = await open("./ui_appearance_app.tsx", OPEN);
  await app.press("id:settings-pane-compact");
  await app.waitFor("text:pane compact");
  expect(app.accessibility("id:settings-pane-compact")!.selected).toBe(true);
});

test("a_color_field_reports_a_valid_hex", async () => {
  const app = await open("./ui_appearance_app.tsx", OPEN);
  await app.type("id:hex-blank-hex", "#ff0000");
  await app.waitFor("text:blank #ff0000");
});

test("a_color_field_shows_an_error_and_keeps_its_value_on_invalid_input", async () => {
  const app = await open("./ui_appearance_app.tsx", OPEN);
  await app.type("id:hex-blank-hex", "#12");
  await app.waitFor("id:hex-blank-error");
  expect(app.texts()).toContain("blank ");
});
