import { expect, open, test } from "nsh/test";
import type { AccessibilityNode, App } from "nsh/test";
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

function starsOn(app: App): number {
  const count = (node: AccessibilityNode): number =>
    (node.label?.startsWith("Star ") === true && node.selected === true ? 1 : 0) + (node.children ?? []).reduce((sum, child) => sum + count(child), 0);
  const root = app.accessibility();
  return root === null ? 0 : count(root);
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
  await app.press("role:tab[Grid]");
  await settle(app);
  await app.waitFor("text:Card 1");
  await app.waitFor("text:/^Cards 1–\\d+$/");
  expect(starsOn(app)).toBe(0);
  await app.press("label:Star 2");
  await settle(app);
  await app.waitFor("text:1 starred");
  expect(starsOn(app)).toBe(1);
});

test("a_scroll_past_the_screen_keeps_the_stars_with_their_cards", async () => {
  const app = await boot();
  await app.press("role:tab[Grid]");
  await settle(app);
  await app.waitFor("text:Card 1");
  await app.press("label:Star 2");
  await settle(app);
  expect(starsOn(app)).toBe(1);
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
  expect(starsOn(app)).toBeLessThanOrEqual(1);
  expect(app.count("text:1 starred")).toBe(1);
  await app.scroll("id:grid", -5200);
  await settle(app, 4000);
  await app.waitFor("text:Card 2");
  expect(starsOn(app)).toBe(1);
});

test("the_start_loader_brings_new_messages_without_jumping", async () => {
  const app = await boot();
  await app.press("role:tab[Chat]");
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
  await app.press("role:tab[Chat]");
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
  await app.press("role:tab[Chat]");
  await settle(app);
  await app.waitFor("text:msg 280");
  await app.scroll("id:chat-list", -1200);
  await settle(app, 4000);
  for (let step = 0; step < 4 && app.count("text:msg 226") === 0; step += 1) {
    await app.scroll("id:chat-list", -400);
    await settle(app);
  }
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
  await app.press("role:tab[Calendar]");
  await settle(app);
  await app.waitFor("text:November 2026");
  await app.waitFor("text:Selected 2026-11-12. Weekends are off.");
  await app.press("id:calendar-day-2026-11-18");
  await settle(app);
  await app.waitFor("text:Selected 2026-11-18. Weekends are off.");
  expect(app.enabled("id:calendar-day-2026-11-14")).toBe(false);
  expect(app.count("text:Selected 2026-11-18. Weekends are off.")).toBeGreaterThan(0);
});

test("choosing_a_page_shows_its_rows", async () => {
  const app = await boot();
  await app.press("role:tab[Pages]");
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

const PHONE = { platform: "ios" as const, width: 390, height: 844 };
const DESKTOP = { platform: "macos" as const, width: 1200, height: 800 };
const PHONE_SHORT = { platform: "ios" as const, width: 390, height: 520 };
const DESKTOP_SHORT = { platform: "macos" as const, width: 1200, height: 440 };
const SIZES = [PHONE, DESKTOP, PHONE_SHORT, DESKTOP_SHORT];
type Size = (typeof SIZES)[number];
const ENDS: Record<string, string> = {
  orders: "text:8 orders · $1265.50",
  tree: "id:tree-status",
  calendar: "id:calendar-status",
  carousel: "id:carousel-caption",
  pager: "id:pager",
};
const INTRO = "text:Tables, a tree, a calendar, a chat and a carousel.";

async function shell(size: Size, view: string): Promise<App> {
  const app = await open("..", { clock: { time: 0 }, ...size });
  await app.press(size.platform === "ios" ? "id:page-lists" : "id:nav-lists");
  await app.waitFor("id:lists-tab-orders");
  if (view !== "orders") await app.press(`id:lists-tab-${view}`);
  await settle(app, 1000);
  return app;
}

function headerBottom(app: App): number {
  const header = app.layout("id:page-header");
  return header === null ? 0 : header.y + header.height;
}

function floorOf(app: App, size: Size): number {
  const bar = app.layout("id:shell-tabbar");
  return bar === null ? size.height : bar.y;
}

function bottomOf(app: App, selector: string): number {
  const box = app.layout(selector);
  return box === null ? Number.POSITIVE_INFINITY : box.y + box.height;
}

for (const size of SIZES) {
  const name = `${size.platform === "ios" ? "phone" : "desktop"}_${size.height}`;
  for (const view of Object.keys(ENDS)) {
    test(`lists_${view}_scrolls_under_the_header_and_clears_the_tab_bar_on_${name}`, async () => {
      const app = await shell(size, view);
      const intro = app.layout(INTRO);
      expect(intro).not.toBeNull();
      expect(intro!.y).toBeGreaterThanOrEqual(headerBottom(app));
      await app.scroll("id:page-scroll", 6000).catch(() => undefined);
      await settle(app, 1000);
      expect(bottomOf(app, ENDS[view])).toBeLessThanOrEqual(floorOf(app, size));
    });
  }
  for (const view of ["quotes", "grid"]) {
    test(`lists_${view}_starts_below_the_header_on_${name}`, async () => {
      const app = await shell(size, view);
      const intro = app.layout(INTRO);
      expect(intro).not.toBeNull();
      expect(intro!.y).toBeGreaterThanOrEqual(headerBottom(app));
      expect(app.layout(view === "quotes" ? "id:quotes-table" : "id:grid")).not.toBeNull();
    });
  }
  test(`lists_chat_composer_ends_above_the_tab_bar_on_${name}`, async () => {
    const app = await shell(size, "chat");
    const intro = app.layout(INTRO);
    expect(intro!.y).toBeGreaterThanOrEqual(headerBottom(app));
    expect(bottomOf(app, "id:chat-send")).toBeLessThanOrEqual(floorOf(app, size));
    expect(bottomOf(app, "id:chat-draft")).toBeLessThanOrEqual(floorOf(app, size));
  });
}

test("chat_send_is_off_until_a_message_is_typed", async () => {
  const app = await boot();
  await app.press("role:tab[Chat]");
  await settle(app);
  expect(app.enabled("id:chat-send")).toBe(false);
  await app.type("id:chat-draft", "Hello");
  await settle(app);
  expect(app.enabled("id:chat-send")).toBe(true);
});

test("the_chat_draft_and_send_are_the_same_height", async () => {
  const app = await boot();
  await app.press("role:tab[Chat]");
  await settle(app);
  const draft = app.layout("id:chat-draft");
  const send = app.layout("id:chat-send");
  expect(draft).not.toBeNull();
  expect(send).not.toBeNull();
  expect(Math.round(send!.height)).toBe(Math.round(draft!.height));
});

test("a_star_button_keeps_its_own_width_inside_its_card", async () => {
  const app = await boot();
  await app.press("role:tab[Grid]");
  await settle(app);
  await app.waitFor("text:Card 1");
  const star = app.layout("label:Star 2");
  expect(star).not.toBeNull();
  expect(star!.width).toBeLessThan(80);
});

test("orders_are_a_table_with_a_column_for_each_field", async () => {
  const app = await shell(DESKTOP, "orders");
  await app.waitFor("id:orders-table");
  for (const title of ["Order", "Item", "Status", "Amount"]) await app.waitFor(`id:orders-table >> text:${title}`);
  const item = app.layout("id:orders-table >> text:Desk lamp")!;
  const status = app.layout("id:orders-table >> text:Cancelled")!;
  const amount = app.layout("id:orders-table >> text:$89.00")!;
  expect(Math.abs(amount.y + amount.height / 2 - (item.y + item.height / 2))).toBeLessThan(4);
  expect(status.x).toBeGreaterThan(item.x + item.width);
  expect(amount.x).toBeGreaterThan(status.x + status.width);
});

test("a_carousel_slide_has_room_and_stops_at_the_text_width", async () => {
  const app = await shell(DESKTOP, "carousel");
  await app.waitFor("id:carousel");
  const box = app.layout("id:carousel")!;
  expect(box.height).toBeGreaterThan(200);
  expect(box.width).toBeLessThanOrEqual(720);
  const slide = app.layout("text:Atlas")!;
  expect(slide.y).toBeGreaterThan(box.y);
  expect(slide.y + slide.height).toBeLessThan(box.y + box.height);
});

test("the_tree_is_no_wider_than_a_field", async () => {
  const app = await shell(DESKTOP, "tree");
  await app.waitFor("id:tree");
  expect(app.layout("id:tree")!.width).toBeLessThanOrEqual(360);
});
