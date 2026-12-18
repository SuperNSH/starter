import { expect, open, test } from "nsh/test";
import type { App } from "nsh/test";
import { crashStub } from "./store/crashStub";
import { quoteRows, sortQuotes } from "../src/showcase/lists/data";
import { newerPage, olderPage, OLDEST, PAGE, WINDOW_BOTTOM, WINDOW_TOP } from "../src/showcase/lists/chat_data";

async function boot(): Promise<App> {
  const app = await open("./lists_app.tsx", { platform: "macos", width: 600, height: 844, clock: {}, modules: { "starter-native": crashStub() } as never });
  await app.waitFor("text:Orders");
  return app;
}

async function settle(app: App, ms = 2000): Promise<void> {
  for (let elapsed = 0; elapsed < ms; elapsed += 250) await app.clock!.runFor(250);
}

function visibleMsgs(app: App): number[] {
  const ids = app
    .texts()
    .map((text) => text.match(/^msg (\d+)$/))
    .filter((match): match is RegExpMatchArray => match !== null)
    .map((match) => Number(match[1]));
  return [...new Set(ids)].sort((a, b) => a - b);
}

function spanOf(ids: number[]): number {
  return ids.length === 0 ? 0 : ids[ids.length - 1] - ids[0] + 1;
}

test("chat_pages_stay_contiguous_with_the_window", () => {
  let window: number[] = Array.from({ length: WINDOW_TOP - WINDOW_BOTTOM + 1 }, (_, i) => WINDOW_TOP - i);
  let newerUntil = WINDOW_TOP;
  let olderUntil = WINDOW_BOTTOM;
  let received = 300;
  const loadNewer = () => {
    const page = newerPage(newerUntil, received);
    newerUntil = page[0];
    window = [...page, ...window];
  };
  const loadOlder = () => {
    const page = olderPage(olderUntil);
    olderUntil = page[page.length - 1];
    window = [...window, ...page];
  };
  loadNewer();
  loadNewer();
  loadOlder();
  loadOlder();
  received += 1;
  loadNewer();
  loadOlder();
  received += 1;
  loadNewer();
  for (let i = 0; i + 1 < window.length; i += 1) expect(window[i]).toBe(window[i + 1] + 1);
  expect(window[0]).toBe(newerUntil);
  expect(window[window.length - 1]).toBe(olderUntil);
  expect(window[0]).toBeLessThanOrEqual(received);
  expect(window[window.length - 1]).toBeGreaterThanOrEqual(OLDEST);
  expect(newerUntil).toBe(received);
  expect(olderUntil).toBe(240 - 3 * PAGE);
});

test("sorting_a_column_orders_the_rows", async () => {
  const app = await boot();
  await app.press("id:lists-tab-quotes");
  await settle(app);
  await app.waitFor("text:AAPL");
  await app.press("id:sort:price");
  await settle(app);
  const cheapest = sortQuotes(quoteRows(3000), "price", false)[0].symbol;
  await app.waitFor(`text:${cheapest}`);
  expect(app.count("text:AAPL")).toBe(0);
  await app.press("id:sort:price");
  await settle(app);
  const priciest = sortQuotes(quoteRows(3000), "price", true)[0].symbol;
  await app.waitFor(`text:${priciest}`);
  expect(app.count(`text:${cheapest}`)).toBe(0);
});

test("the_grid_header_counts_cards_from_one_and_a_star_says_it_is_on", async () => {
  const app = await boot();
  await app.press("label:Grid");
  await settle(app);
  await app.waitFor("text:Card 1");
  await app.waitFor("text:/^Cards 1–\\d+$/");
  expect(app.count("text:★")).toBe(0);
  await app.press("label:Star 2");
  await settle(app);
  await app.waitFor("text:1 starred");
  expect(app.count("text:★")).toBe(1);
});

test("a_scroll_past_the_screen_keeps_the_stars_with_their_cards", async () => {
  const app = await boot();
  await app.press("label:Grid");
  await settle(app);
  await app.waitFor("text:Card 1");
  await app.press("label:Star 2");
  await settle(app);
  expect(app.count("text:★")).toBe(1);
  expect(app.count("text:1 starred")).toBe(1);
  await app.scroll("id:grid", 4000);
  await settle(app, 4000);
  await app.scroll("id:grid", 2000);
  await settle(app, 4000);
  for (let step = 0; step < 8 && app.count("text:Card 145") === 0; step += 1) {
    await app.scroll("id:grid", 300);
    await settle(app, 1000);
  }
  await app.waitFor("text:Card 145");
  await app.scroll("id:grid", -600);
  await settle(app, 4000);
  await app.waitFor("text:Card 135");
  expect(app.count("text:★")).toBe(1);
  await app.scroll("id:grid", -5200);
  await settle(app, 4000);
  await app.waitFor("text:Card 2");
  expect(app.count("text:★")).toBe(1);
});

test("the_start_loader_brings_new_messages_without_jumping", async () => {
  const app = await boot();
  await app.press("label:Chat");
  await settle(app);
  await app.waitFor("text:msg 280");
  await app.scroll("id:chat-list", -800);
  await settle(app, 4000);
  await app.scroll("id:chat-list", 2000);
  await settle(app, 4000);
  await app.waitFor("text:msg 300");
  await app.scroll("id:chat-list", -1600);
  await settle(app, 4000);
  const before = visibleMsgs(app);
  await app.press("id:chat-receive");
  await settle(app);
  await app.scroll("id:chat-list", 800);
  await settle(app, 4000);
  await app.scroll("id:chat-list", -800);
  await settle(app, 4000);
  const after = visibleMsgs(app);
  const kept = before.filter((id) => id >= 240 && id <= 275);
  const missing = kept.filter((id) => !after.includes(id));
  expect(missing).toEqual([]);
  expect(app.count("text:msg 301")).toBe(0);
  await app.press("id:chat-latest");
  await settle(app);
  await app.waitFor("text:msg 301");
});

test("a_sent_message_brings_the_unloaded_newer_ones_with_it", async () => {
  const app = await boot();
  await app.press("label:Chat");
  await settle(app);
  await app.waitFor("text:msg 280");
  await app.type("id:chat-draft", "Shipping now");
  await settle(app);
  await app.press("id:chat-send");
  await settle(app);
  await app.waitFor("text:msg 301");
  await app.waitFor("text:msg 300");
  const ids = visibleMsgs(app);
  expect(spanOf(ids)).toBe(ids.length);
});

test("loading_older_messages_appends_at_the_top", async () => {
  const app = await boot();
  await app.press("label:Chat");
  await settle(app);
  await app.waitFor("text:msg 280");
  await app.scroll("id:chat-list", -1200);
  await settle(app, 4000);
  await app.waitFor("text:msg 226");
  expect(app.count("text:msg 239")).toBeGreaterThan(0);
  await app.scroll("id:chat-list", -2000);
  await settle(app, 4000);
  await app.scroll("id:chat-list", -600);
  await settle(app, 4000);
  for (let step = 0; step < 8 && app.count("text:msg 170") === 0; step += 1) {
    await app.scroll("id:chat-list", -600);
    await settle(app, 1500);
  }
  await app.waitFor("text:msg 170");
  const ids = visibleMsgs(app);
  expect(spanOf(ids)).toBe(ids.length);
});

test("picking_a_day_selects_it_and_weekends_refuse", async () => {
  const app = await boot();
  await app.press("label:Calendar");
  await settle(app);
  await app.waitFor("text:November 2026");
  await app.waitFor("text:Selected 2026-11-12. Weekends are off.");
  await app.press("label:2026-11-18");
  await settle(app);
  await app.waitFor("text:Selected 2026-11-18. Weekends are off.");
  expect(app.enabled("label:2026-11-14")).toBe(false);
  expect(app.count("text:Selected 2026-11-18. Weekends are off.")).toBeGreaterThan(0);
});

test("choosing_a_page_shows_its_rows", async () => {
  const app = await boot();
  await app.press("label:Pages");
  await settle(app);
  await app.waitFor("text:Archive 1");
  await app.waitFor("text:Page 1 of 50");
  await app.press("text:3");
  await settle(app);
  await app.waitFor("text:Page 3 of 50");
  await app.waitFor("text:Archive 21");
  expect(app.count("text:Archive 1")).toBe(0);
});

test("a_switcher_chip_opens_its_view_by_test_id", async () => {
  const app = await boot();
  await app.press("id:lists-tab-quotes");
  await settle(app);
  await app.waitFor("text:3000 rows, in table order. Titles sort.");
});
