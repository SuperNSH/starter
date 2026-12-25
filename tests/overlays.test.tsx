import { expect, open, test, type App } from "nsh/test";
import { pressClear } from "./clear";

async function runFor(app: App, ms: number): Promise<void> {
  for (let left = ms; left > 0; left -= 250) await app.clock!.runFor(Math.min(250, left));
}

function desktop(): Promise<App> {
  return open("./overlays_app.tsx", { platform: "macos", width: 900, height: 700, clock: { time: 0 } });
}

function phone(): Promise<App> {
  return open("./overlays_app.tsx", { platform: "ios", width: 390, height: 844, clock: { time: 0 } });
}

async function reveal(app: App, selector: string): Promise<void> {
  for (let i = 0; i < 12; i++) {
    try {
      await app.waitFor(selector, { timeout: 120 });
      return;
    } catch {
      await app.scroll("id:overlays-scroll", 600);
    }
  }
  throw new Error(`${selector} never came on screen`);
}

test("the_dialog_closes_on_escape_and_returns_focus", async () => {
  const app = await desktop();
  await app.waitFor("role:button[Rename file…]");
  await app.press("role:button[Rename file…]");
  await app.waitFor("text:Rename file");
  await app.keyboard.press("tab");
  await app.keyboard.press("escape");
  await app.waitFor("text:Closed with Escape");
  await app.waitFor("text:Rename file", { state: "gone", timeout: 2000 });
  await app.waitFor("text:Focus: rename trigger");
});

test("the_dialog_keeps_escape_out_when_the_prop_says_so", async () => {
  const app = await desktop();
  await app.waitFor("role:button[Rename file…]");
  await app.press("role:switch[Escape closes]");
  await app.press("role:button[Rename file…]");
  await app.waitFor("text:Rename file");
  await app.keyboard.press("tab");
  await app.keyboard.press("escape");
  await app.waitFor("text:Escape ignored (close_on_escape is off)");
});

test("the_dialog_closes_on_a_scrim_press", async () => {
  const app = await desktop();
  await app.waitFor("role:button[Rename file…]");
  await app.press("role:button[Rename file…]");
  await app.waitFor("text:Rename file");
  await app.press("id:dismiss-scrim", { position: { x: 8, y: 8 } });
  await app.waitFor("text:Closed with the scrim");
  await app.waitFor("text:Rename file", { state: "gone", timeout: 2000 });
});

test("the_alert_dialog_deletes_the_draft_from_the_flow", async () => {
  const app = await desktop();
  app.onDialog((dialog) => (dialog.buttons.includes("Delete draft") ? "Delete draft" : null));
  await app.waitFor("role:button[Delete draft…]");
  await app.press("role:button[Delete draft…]");
  await app.waitFor("text:Deleted the draft");
  await app.waitFor("text:Draft: deleted");
  expect(app.enabled("role:button[Delete draft…]")).toBe(false);
});

test("the_action_sheet_reports_the_cancel_answer", async () => {
  const app = await desktop();
  await app.waitFor("role:button[Draft options…]");
  await app.press("role:button[Draft options…]");
  await app.waitFor("role:button[Duplicate first]");
  await app.keyboard.press("tab");
  await app.keyboard.press("escape");
  await app.waitFor("text:Dismissed without a choice");
});

test("the_sheet_opens_from_the_bottom_on_desktop_width", async () => {
  const app = await desktop();
  await reveal(app, "role:button[Notification settings…]");
  await app.press("role:button[Notification settings…]");
  await app.waitFor("text:Opened");
  await app.waitFor("id:sheet-close");
  expect(app.layout("id:sheet-close")!.y).toBeGreaterThan(350);
  expect(app.layout("role:button[Done]")!.y).toBeGreaterThan(app.layout("id:sheet-close")!.y);
  expect(app.count("id:overlays-sheet-height")).toBe(0);
});

test("the_sheet_opens_as_a_bottom_sheet_on_phone_width", async () => {
  const app = await phone();
  await reveal(app, "role:button[Notification settings…]");
  await app.nativeEvent("id:overlays-sheet-height", "change", { index: 2 });
  await app.waitFor("text:Detent step 2 of 0–2");
  await app.press("role:button[Notification settings…]");
  await app.waitFor("text:Opened");
  await app.waitFor("id:sheet-tall-marker");
  await app.press("role:button[Done]");
  await app.waitFor("text:Closed (Done)");
  await app.nativeEvent("id:overlays-sheet-height", "change", { index: 0 });
  await app.waitFor("text:Detent step 0 of 0–2");
  await app.press("role:button[Notification settings…]");
  await app.waitFor("text:Opened");
  await app.waitFor("text:Done");
  await app.waitFor("id:sheet-tall-marker", { state: "gone", timeout: 2000 });
});

test("an_invite_adds_the_address_once", async () => {
  const app = await desktop();
  await reveal(app, "id:share-trigger");
  await app.press("id:share-trigger");
  await app.waitFor("text:Share “Q3 roadmap”");
  for (let i = 0; i < 2; i++) {
    await app.type("id:invite-field", "ada@example.com");
    await app.press("role:button[Invite]");
  }
  await app.waitFor("text:ada@example.com is already invited");
  expect(app.value("id:invite-field")).toBe("ada@example.com");
  await app.clear("id:invite-field");
  expect(app.count("text:/^ada@example.com$/")).toBe(1);
});

test("the_popover_closes_on_a_press_outside", async () => {
  const app = await desktop();
  await reveal(app, "id:share-trigger");
  await app.press("id:share-trigger");
  await app.waitFor("text:opened (trigger)");
  await app.waitFor("text:Share “Q3 roadmap”");
  await app.press("role:button[Copy link]");
  await app.waitFor("text:closed (press outside)");
  await app.waitFor("text:Link copied");
  await app.waitFor("text:Share “Q3 roadmap”", { state: "gone", timeout: 2000 });
});

test("the_menu_selects_items_and_toggles_the_checkable_one", async () => {
  const app = await desktop();
  await reveal(app, "id:actions-trigger");
  await app.press("id:actions-trigger");
  await app.waitFor("role:menuitem[Rename]");
  await app.press("role:menuitem[Rename]");
  await app.waitFor("text:Renamed");
  await app.waitFor("role:menuitem[Rename]", { state: "gone", timeout: 2000 });
  await app.press("id:actions-trigger");
  await app.waitFor("role:menuitemcheckbox[Show line numbers]");
  await app.waitFor("text:Line numbers: on");
  await app.press("role:menuitemcheckbox[Show line numbers]");
  await app.waitFor("text:Line numbers: off");
});

test("the_context_menu_opens_on_a_right_click", async () => {
  const app = await desktop();
  await reveal(app, "id:file-card");
  await app.rightClick("id:file-card");
  await app.waitFor("role:menuitem[Copy]");
  await app.press("role:menuitem[Copy]");
  await app.waitFor("text:Copied");
});

test("the_menu_opens_beside_its_button_on_a_phone", async () => {
  const app = await phone();
  await reveal(app, "id:actions-trigger");
  await pressClear(app, "id:overlays-scroll", "id:actions-trigger");
  await app.waitFor("role:menuitem[Rename]");
  const button = app.layout("id:actions-trigger")!;
  const row = app.layout("role:menuitem[Rename]")!;
  expect(row.x).toBeGreaterThanOrEqual(button.x);
  expect(row.width).toBeLessThan(button.width);
  await app.press("role:menuitem[Rename]");
  await app.waitFor("text:Renamed");
});

test("the_hover_card_opens_on_a_hover", async () => {
  const app = await desktop();
  await reveal(app, "id:hover-card-trigger");
  await app.hover("id:hover-card-trigger");
  await runFor(app, 400);
  await app.waitFor("text:opened (hover)");
  await app.waitFor("role:button[Follow]");
  await app.press("role:button[Follow]");
  await app.waitFor("text:Following Mira Chen");
});

test("the_tooltip_opens_from_the_app_on_touch", async () => {
  const app = await desktop();
  await reveal(app, "role:button[Toggle hint]");
  await app.press("role:button[Toggle hint]");
  await app.waitFor("text:Hint shown");
  await app.waitFor("text:Saves the draft (⌘S)");
  await app.press("role:button[Toggle hint]");
  await app.waitFor("text:Hint hidden");
});

test("toasts_queue_in_order_and_dismiss_on_the_clock", async () => {
  const app = await desktop();
  await reveal(app, "role:button[Save the draft]");
  await app.press("role:button[Save the draft]");
  await app.press("role:button[Sync now]");
  await app.press("role:button[Announce]");
  await app.waitFor("text:Queue: Draft saved → Sync failed → Invitation sent");
  await app.waitFor("text:Draft saved");
  await runFor(app, 4400);
  await app.waitFor("text:Queue: Sync failed");
  await app.waitFor("text:Draft saved", { state: "gone", timeout: 2000 });
  await app.press("role:button[Try again]");
  await app.waitFor("text:Queue: (empty)");
});

test("the_dock_drag_lands_in_the_layout_data", async () => {
  const app = await desktop();
  await reveal(app, "id:tab-terminal");
  await app.waitFor("text:Layout: row([Readme, main.rs] [Preview])");
  await app.drag("id:tab-preview", { x: -100, y: -10 });
  await app.waitFor("text:Layout: row([Readme, main.rs, Preview])");
  await app.press("role:button[Reset layout]");
  await app.waitFor("text:Layout: row([Readme, main.rs] [Preview])");
});

test("the_resizable_panel_steps_from_the_keyboard_path", async () => {
  const app = await desktop();
  await reveal(app, "role:button[Wider]");
  await app.press("role:button[Wider]");
  await app.waitFor("text:First panel at 240 pt");
  await app.press("role:button[Narrower]");
  await app.waitFor("text:First panel at 200 pt");
});
