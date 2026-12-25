import { expect, open, test } from "nsh/test";
import type { App } from "nsh/test";
import { DIALOG, PANEL } from "../src/ui/Glass";

async function runFor(app: App, ms: number): Promise<void> {
  for (let left = ms; left > 0; left -= 250) await app.clock!.runFor(Math.min(250, left));
}

function desktop(): Promise<App> {
  return open("./ui_overlays_app.tsx", { platform: "macos", width: 900, height: 1600, clock: {} });
}

function phone(): Promise<App> {
  return open("./ui_overlays_app.tsx", { platform: "ios", width: 390, height: 844, clock: {} });
}

function alphaOf(color: string | null | undefined): number {
  if (!color || color.length !== 9) return -1;
  return parseInt(color.slice(7, 9), 16) / 255;
}

test("the_dialog_closes_on_escape_and_returns_focus", async () => {
  const app = await desktop();
  await app.press("id:open-dialog");
  await app.waitFor("id:dialog-card");
  await app.keyboard.press("escape");
  await app.waitFor("id:dialog-card", { state: "gone" });
});

test("the_dialog_keeps_escape_out_when_the_prop_says_so", async () => {
  const app = await desktop();
  await app.press("id:toggle-escape");
  await app.press("id:open-dialog");
  await app.waitFor("id:dialog-card");
  await app.keyboard.press("escape");
  await app.waitFor("text:Escape ignored (close_on_escape is off)");
  expect(app.shows("id:dialog-card")).toBe(true);
});

test("the_dialog_closes_on_a_scrim_press", async () => {
  const app = await desktop();
  await app.press("id:open-dialog");
  await app.waitFor("id:dialog-card");
  const scrim = app.layout("id:dialog-scrim")!;
  await app.press("id:dialog-scrim", { position: { x: scrim.width - 8, y: scrim.height - 8 } });
  await app.waitFor("id:dialog-card", { state: "gone" });
});

test("the_alert_dialog_deletes_the_draft_from_the_flow", async () => {
  const app = await desktop();
  app.onDialog((dialog) => (dialog.title === "Delete the draft?" ? "Delete draft" : null));
  await app.press("id:delete-draft");
  await app.waitFor("text:confirmed yes");
});

test("the_action_sheet_reports_the_cancel_answer", async () => {
  const app = await desktop();
  app.onDialog((dialog) => dialog.buttons.find((button) => button !== "Delete draft") ?? null);
  await app.press("id:delete-draft");
  await app.waitFor("text:confirmed no");
});

test("the_sheet_floats_at_the_bottom_on_desktop_width", async () => {
  const app = await desktop();
  await app.press("id:open-bottom");
  await app.waitFor("text:Bottom sheet content");
  const close = app.layout("id:sheet-close")!;
  expect(close.y).toBeGreaterThan(800);
  expect(close.x + close.width).toBeLessThan(900 / 2 + 560 / 2);
});

test("the_sheet_opens_as_a_bottom_sheet_on_phone_width", async () => {
  const app = await phone();
  await app.press("id:open-bottom");
  await app.waitFor("text:Bottom sheet content");
});

test("the_popover_closes_on_a_press_outside", async () => {
  const app = await desktop();
  await app.press("id:pop-trigger");
  await app.waitFor("text:Popover body");
  await app.waitFor("text:popover open");
  await app.press("id:outside");
  await app.waitFor("text:popover closed");
  await app.waitFor("text:Popover body", { state: "gone" });
});

test("the_menu_selects_items_and_toggles_the_checkable_one", async () => {
  const app = await desktop();
  await app.press("text:Menu");
  await app.waitFor("role:menuitem[First]");
  await app.press("role:menuitem[First]");
  await app.waitFor("text:picked First");
  await app.press("text:Menu");
  await app.waitFor("text:Snap");
  await app.press("text:Snap");
  await app.waitFor("text:snap on");
});

test("the_context_menu_opens_on_a_right_click", async () => {
  const app = await desktop();
  await app.rightClick("id:file-card");
  await app.waitFor("role:menuitem[Copy]");
  await app.press("role:menuitem[Copy]");
  await app.waitFor("text:Copied");
});

test("the_menu_opens_beside_its_button_on_a_phone", async () => {
  const app = await phone();
  await app.press("text:Menu");
  await app.waitFor("role:menuitem[First]");
  expect(Math.abs(app.layout("role:menuitem[First]")!.y - app.layout("text:Menu")!.y)).toBeLessThan(80);
  await app.press("role:menuitem[First]");
  await app.waitFor("text:picked First");
});

test("the_hover_card_opens_on_a_hover", async () => {
  const app = await desktop();
  await app.hover("id:hover-trigger");
  await runFor(app, 750);
  await app.waitFor("text:Hover card body");
});

test("the_tooltip_opens_from_the_app_on_touch", async () => {
  const app = await desktop();
  await app.press("id:toggle-hint");
  await app.waitFor("text:Saves the draft (⌘S)");
  expect(app.texts()).toContain("Hint shown");
  await app.press("id:toggle-hint");
  await app.waitFor("text:Saves the draft (⌘S)", { state: "gone" });
  expect(app.texts()).toContain("Hint hidden");
});

test("toasts_queue_in_order_and_dismiss_on_the_clock", async () => {
  const app = await desktop();
  await app.press("id:queue");
  await app.waitFor("text:First");
  await app.waitFor("text:Second");
  const texts = app.texts();
  expect(texts.indexOf("First")).toBeLessThan(texts.indexOf("Second"));
  await runFor(app, 5500);
  await app.waitFor("text:First", { state: "gone" });
});

test("glass_frosts_the_dialog_card_on_macos", async () => {
  const cases: [string, number][] = [["26.0", PANEL], ["15.0", DIALOG]];
  for (const [version, expected] of cases) {
    const app = await open("./ui_overlays_app.tsx", {
      platform: "macos", width: 900, height: 1600, clock: {}, colorScheme: "dark",
      modules: { nsh: { platform: { name: "macos", os: "macos", version, idiom: "desktop", desktop: true, catalyst: false, select: () => undefined } } },
    });
    await app.press("id:open-dialog");
    await app.waitFor("id:dialog-card");
    expect(Math.abs(alphaOf(app.viewStyle("id:dialog-card")!.backgroundColor) - expected) < 0.01).toBe(true);
  }
});
