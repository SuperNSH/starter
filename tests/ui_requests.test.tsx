import { expect, open, test } from "nsh/test";
import { menuAction, menuGroup } from "../src/ui/Desktop";

test("menu_groups_keep_their_submenus", () => {
  const group = menuGroup("File", [menuAction("Open", () => {})]);
  expect((group as { label?: string }).label).toBe("File");
  const items = (group as { submenu?: unknown[] }).submenu;
  expect(items?.length).toBe(1);
});

test("body_and_text_clamp_their_lines", async () => {
  const app = await open("./ui_requests_app.tsx", { platform: "macos", width: 600, height: 800, clock: {} });
  const clamped = app.layout("id:clamped")!;
  const full = app.layout("id:full")!;
  expect(clamped.height).toBeLessThan(full.height);
});

test("a_button_takes_an_accessor_label_and_keeps_its_label_style", async () => {
  const app = await open("./ui_requests_app.tsx", { platform: "macos", width: 600, height: 800, clock: {} });
  expect(app.texts()).toContain("count 0");
  expect(app.spanStyle("text:count 0").fontWeight).toBe(500);
  await app.press("id:counter");
  expect(app.texts()).toContain("count 1");
});

test("a_sheet_closing_returns_the_focus_to_the_rows", async () => {
  const app = await open("./ui_requests_app.tsx", { platform: "macos", width: 600, height: 800, clock: {} });
  await app.press("id:open-sheet");
  await app.waitFor("text:Sheet body");
  await app.press("id:close-sheet");
  await app.waitFor("text:Sheet body", { state: "gone" });
  await app.waitFor("text:rows focused 1");
});
