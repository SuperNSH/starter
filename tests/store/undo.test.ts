import { expect, test } from "nsh/test";
import { openHarness, row, waitRow } from "./read";

test("undo_returns_to_the_recorded_state", async () => {
  const app = await openHarness({});
  const parts = row(app, "undo-probe").split("|");
  expect(parts.slice(0, 3).join("|")).toBe('empty|{"kind":"nav","routes":["diagnostics"]}|{"kind":"nav","routes":[]}');
});

test("the_stack_is_bounded", async () => {
  const app = await openHarness({});
  expect(row(app, "undo-probe").split("|").slice(3, 5).join("|")).toBe("50|10");
});

test("mixed_entries_keep_labels_and_inverse_states", async () => {
  const app = await openHarness({});
  expect(row(app, "undo-probe").split("|").slice(5).join("|")).toBe(
    'Theme change,Go to Settings|{"kind":"dark","wasDark":false}|1/1|{"kind":"dark","wasDark":true}|Theme change',
  );
});

test("diagnostics_actions_and_undo_labels", async () => {
  const app = await openHarness({});
  await app.press("id:b-push-diagnostics");
  await waitRow(app, "undo", /^1 to undo, 0 to redo: Go to Diagnostics$/);
  await app.press("id:b-push-diagnostics");
  await app.press("id:b-push-diagnostics");
  expect(row(app, "undo")).toBe("3 to undo, 0 to redo: Go to Diagnostics, Go to Diagnostics, Go to Diagnostics");
  await app.press("id:b-pop");
  await waitRow(app, "undo", /^4 to undo, 0 to redo: Go back, Go to Diagnostics, Go to Diagnostics, Go to Diagnostics$/);
  expect(row(app, "nav")).toBe("");
});

test("undo_walks_back_over_navigation_and_appearance", async () => {
  const app = await openHarness({ "app.config": '{"schema_version":2,"interface_style":"classic"}' });
  expect(row(app, "look")).toBe("default|classic|classic|true");
  await app.press("id:b-open-items");
  await app.press("id:b-toggle-theme");
  await app.press("id:b-palette-gruvbox");
  await app.press("id:b-glass");
  await app.press("id:b-push-diagnostics");
  expect(row(app, "nav")).toBe("items,diagnostics");
  expect(row(app, "look")).toBe("gruvbox|glass|glass|true");

  await app.press("id:b-undo");
  await waitRow(app, "nav", /^items$/);
  await app.press("id:b-undo");
  await waitRow(app, "look", /^gruvbox\|classic\|/);
  await app.press("id:b-undo");
  await waitRow(app, "look", /^default\|classic\|/);
  await app.press("id:b-undo");
  await waitRow(app, "look", /^default\|classic\|classic\|true$/);
  await app.press("id:b-undo");
  await waitRow(app, "nav", /^$/);
  expect(row(app, "undo")).toMatch(/^0 to undo, 5 to redo:/);

  await app.press("id:b-redo");
  await waitRow(app, "nav", /^items$/);
  await app.press("id:b-redo");
  await app.press("id:b-redo");
  await app.press("id:b-redo");
  await waitRow(app, "look", /^gruvbox\|glass\|glass\|true$/);
  await app.press("id:b-redo");
  await waitRow(app, "nav", /^items,diagnostics$/);
});

test("the_theme_and_palette_are_saved_with_the_change", async () => {
  const app = await openHarness({});
  await app.press("id:b-toggle-theme");
  await app.press("id:b-palette-gruvbox");
  await app.press("id:b-glass");
  await app.waitUntil(() => /"theme":"dark"/.test(app.storage()["app.config"] ?? ""), { timeout: 5000 });
  const stored = app.storage()["app.config"] ?? "";
  expect(stored).toContain('"palette":"gruvbox"');
  expect(stored).toContain('"interface_style":"glass"');
  const again = await openHarness(app.storage());
  expect(row(again, "look")).toBe("gruvbox|glass|glass|true");
  expect(row(again, "config").split("|").slice(2, 5).join("|")).toBe("dark|gruvbox|glass");
});

test("every_palette_reads_as_a_theme_and_keeps_the_app_tokens", async () => {
  const app = await openHarness({});
  expect(row(app, "palettes")).toBe("25|ok|#fbf1c7|string");
});

test("a_palette_overrides_the_base_where_it_sets_a_token", async () => {
  const app = await openHarness({});
  await app.press("id:b-palette-gruvbox");
  await waitRow(app, "look", /^gruvbox\|/);
  expect(row(app, "palettes").split("|").slice(2).join("|")).toBe("#fbf1c7|string");
});
