import { expect, open, test } from "nsh/test";
import type { App } from "nsh/test";

const SCREEN = { width: 390, height: 844 };

async function settle(app: App, ms = 800): Promise<void> {
  for (let left = ms; left > 0; left -= 50) await app.clock!.runFor(50);
}

async function sheet(button: string): Promise<App> {
  const app = await open("./gallery_app.tsx", { platform: "ios", ...SCREEN, clock: {} });
  await app.type("id:gallery-search", "bottom sheet");
  await app.press(button);
  await app.waitFor("id:sheet-close");
  await settle(app);
  return app;
}

const MARGIN = 16;
const BELOW_THE_SCREEN_AT_LOWEST = SCREEN.height * 0.7;
const hidden = (app: App) => app.layout("id:sheet-spare")!.height - MARGIN;

test("pulling_the_pill_moves_the_sheet_between_its_heights", async () => {
  const app = await sheet("id:gallery-sheet-pull");
  const low = hidden(app);
  expect(low).toBeGreaterThan(SCREEN.height * 0.6);
  await app.drag("label:Resize the sheet", { y: -700 });
  await settle(app);
  expect(hidden(app)).toBe(0);
  await app.drag("label:Resize the sheet", { y: 420 });
  await settle(app);
  expect(hidden(app)).toBeGreaterThan(SCREEN.height * 0.4);
  expect(hidden(app)).toBeLessThan(low);
});

test("a_low_sheet_keeps_room_to_scroll_its_last_row_into_view", async () => {
  const app = await sheet("id:gallery-sheet-pull");
  await app.scroll("id:sheet-scroll", 5000);
  await settle(app);
  const last = app.layout("id:gallery-sheet-row-24")!;
  expect(last.y + last.height + BELOW_THE_SCREEN_AT_LOWEST).toBeLessThan(SCREEN.height);
});

test("scrolling_expands_only_the_sheet_that_asks_for_it", async () => {
  const stays = await sheet("id:gallery-sheet-pull");
  const low = hidden(stays);
  await stays.scroll("id:sheet-scroll", 60);
  await settle(stays);
  expect(hidden(stays)).toBe(low);

  const grows = await sheet("id:gallery-sheet-scroll");
  expect(hidden(grows)).toBeGreaterThan(SCREEN.height * 0.4);
  await grows.scroll("id:sheet-scroll", 60);
  await settle(grows);
  expect(hidden(grows)).toBe(0);
});

test("a_swipe_down_closes_a_phone_sheet", async () => {
  const app = await sheet("id:gallery-sheet-fit");
  await app.drag("label:Resize the sheet", { y: 500 });
  await app.waitFor("id:sheet-close", { state: "gone" });
});

test("a_tile_opens_its_screen_with_the_art_across_the_width", async () => {
  const app = await open("..", { platform: "ios", ...SCREEN, clock: {} });
  await app.press("id:page-gallery");
  await settle(app);
  await app.press("id:gallery-group-5");
  await settle(app);
  await app.type("id:gallery-search", "shared element");
  const tile = app.layout("id:gallery-shared-art-2")!;
  await app.press("id:gallery-shared-open-2");
  await settle(app);
  const landed = app.layout("id:gallery-shared-scroll >> id:gallery-shared-art-2")!;
  expect(landed.width).toBeGreaterThan(tile.width * 2);
  expect(landed.height).toBeGreaterThan(tile.height * 2);
});
