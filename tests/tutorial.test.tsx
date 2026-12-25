import { expect, open, test, type App, type OpenOptions } from "nsh/test";
import { bands, cutout, nextProgress, placeCard, progressLabel, startProgress, STEPS, TARGETS, backProgress, isLast, type Rect } from "../src/showcase/tutorial/tour";

function app(options: OpenOptions = {}): Promise<App> {
  return open("..", { clock: { time: 0 }, width: 1024, height: 800, ...options });
}

async function openTutorial(options: OpenOptions = {}): Promise<App> {
  const opened = await app(options);
  await opened.waitFor("text:Everything the boilerplate demonstrates, one page each.");
  await opened.press("id:page-tutorial");
  await opened.waitFor("text:Step 1 of 6");
  return opened;
}

async function remount(opened: App): Promise<void> {
  await opened.press("id:nav-home");
  await opened.press("id:nav-tutorial");
}

function spotlit(opened: App, target: string): Promise<void> {
  return opened.waitUntil(() => {
    const ring = opened.layout("id:tutorial-ring");
    const spot = opened.layout(`id:${target}`);
    if (!ring || !spot || spot.hidden) return false;
    return (
      ring.x <= spot.x &&
      ring.y <= spot.y &&
      ring.x + ring.width >= spot.x + spot.width - 0.5 &&
      ring.y + ring.height >= spot.y + spot.height - 0.5
    );
  }, { timeout: 5000 });
}

test("the_tour_starts_on_the_first_target", async () => {
  const opened = await openTutorial();
  await opened.waitFor("text:Search the orders");
  await spotlit(opened, "tutorial-search");
  expect(opened.enabled("id:tutorial-callout >> role:button[Back]")).toBe(false);
});

test("next_and_back_move_the_spotlight", async () => {
  const opened = await openTutorial();
  await opened.press("role:button[Next]");
  await opened.waitFor("text:Step 2 of 6");
  await opened.waitFor("text:Pick a time range");
  await spotlit(opened, "tutorial-range");
  await opened.press("role:button[Next]");
  await spotlit(opened, "tutorial-metrics");
  await opened.press("id:tutorial-callout >> role:button[Back]");
  await opened.waitFor("text:Step 2 of 6");
  await spotlit(opened, "tutorial-range");
});

test("arrows_step_and_escape_closes", async () => {
  const opened = await openTutorial();
  await opened.keyboard.press("right");
  await opened.waitFor("text:Step 2 of 6");
  await opened.keyboard.press("right");
  await opened.waitFor("text:Step 3 of 6");
  await opened.keyboard.press("left");
  await opened.waitFor("text:Step 2 of 6");
  await opened.keyboard.press("escape");
  await opened.waitFor("id:tutorial-callout", { state: "gone", timeout: 2000 });
  expect(opened.count("id:tutorial-ring")).toBe(0);
});

test("the_last_step_scrolls_its_target_into_view_and_finishes", async () => {
  const opened = await openTutorial({ width: 390, height: 700 });
  for (let step = 2; step <= 6; step += 1) {
    await opened.press("role:button[Next]");
    await opened.waitFor(`text:Step ${step} of 6`);
  }
  await opened.waitFor("text:Come back any time");
  await opened.waitFor("text:Finish");
  await spotlit(opened, "tutorial-restart");
  await opened.press("role:button[Finish]");
  await opened.waitFor("id:tutorial-callout", { state: "gone", timeout: 2000 });
});

test("skip_closes_and_restart_begins_again", async () => {
  const opened = await openTutorial();
  await opened.press("role:button[Next]");
  await opened.press("role:button[Skip the tour]");
  await opened.waitFor("id:tutorial-callout", { state: "gone", timeout: 2000 });
  await opened.press("role:button[Take the tour]");
  await opened.waitFor("text:Step 1 of 6");
  await spotlit(opened, "tutorial-search");
});

test("dont_show_again_keeps_the_tour_closed_on_the_next_visit", async () => {
  const opened = await openTutorial();
  await opened.press("role:button[Skip the tour]");
  await remount(opened);
  await opened.waitFor("text:Step 1 of 6");
  await opened.press("role:checkbox[Don't show again]");
  await opened.press("role:button[Skip the tour]");
  await remount(opened);
  await opened.waitFor("text:Take the tour");
  await opened.clock!.runFor(500);
  expect(opened.count("id:tutorial-callout")).toBe(0);
});

test("dont_show_again_survives_a_relaunch", async () => {
  const first = await openTutorial();
  await first.press("role:checkbox[Don't show again]");
  await first.press("role:button[Skip the tour]");
  await first.waitFor("text:Take the tour");
  const stored = first.storage();
  await first.dispose();

  const again = await open("..", { clock: { time: 0 }, width: 1024, height: 800, storage: stored });
  await again.waitFor("text:Take the tour");
  await again.clock!.runFor(500);
  expect(again.count("id:tutorial-callout")).toBe(0);
});

test("the_search_and_the_switch_narrow_the_orders", async () => {
  const opened = await openTutorial();
  await opened.press("role:button[Skip the tour]");
  await opened.waitFor("text:Ada Lovelace");
  expect(opened.shows("Alan Turing")).toBe(false);
  await opened.press("role:switch[Only active customers]");
  await opened.waitFor("text:Alan Turing");
  await opened.type("text:Search customers and orders", "grace");
  await opened.waitFor("text:Ada Lovelace", { state: "gone", timeout: 1000 });
  expect(opened.shows("Grace Hopper")).toBe(true);
});

test("every_step_spotlights_its_own_target", async () => {
  const opened = await openTutorial();
  const expected = ["tutorial-search", "tutorial-range", "tutorial-metrics", "tutorial-chart", "tutorial-filters", "tutorial-restart"];
  for (const [step, target] of expected.entries()) {
    await opened.waitFor(`text:Step ${step + 1} of 6`);
    await spotlit(opened, target);
    await opened.keyboard.press("right");
  }
});

test("the_page_under_the_tour_takes_no_input_until_it_closes", async () => {
  const opened = await openTutorial();
  await opened.waitFor("id:tutorial-callout");
  const switchSelector = "role:switch[Only active customers]";
  expect(opened.count(switchSelector) > 0 && opened.enabled(switchSelector)).toBe(false);
  expect(opened.enabled("id:tutorial-page")).toBe(false);
  await opened.press("role:button[Skip the tour]");
  await opened.waitFor("id:tutorial-callout", { state: "gone", timeout: 2000 });
  expect(opened.enabled(switchSelector)).toBe(true);
});

test("pure: progress saturates and ends after the last", () => {
  const first = startProgress(2);
  expect(backProgress(first)).toEqual(first);
  const last = nextProgress(first)!;
  expect(isLast(last)).toBe(true);
  expect(progressLabel(last)).toBe("Step 2 of 2");
  expect(nextProgress(last)).toBeNull();
});

test("pure: every step names a target", () => {
  expect(STEPS.every((step) => step.target < TARGETS.length)).toBe(true);
});

test("pure: the cutout pads the target inside the overlay", () => {
  const target: Rect = { x: 2, y: 50, w: 100, h: 20 };
  expect(cutout(target, 8, 104, 400)).toEqual({ x: 0, y: 42, w: 104, h: 36 });
});

test("pure: the bands tile the overlay around the hole", () => {
  const hole: Rect = { x: 10, y: 20, w: 30, h: 40 };
  const area = bands(hole, 100, 200).reduce((sum, rect) => sum + rect.w * rect.h, 0);
  expect(area + hole.w * hole.h).toBe(100 * 200);
  expect(bands(hole, 100, 200)).toEqual([
    { x: 0, y: 0, w: 100, h: 20 },
    { x: 0, y: 60, w: 100, h: 140 },
    { x: 0, y: 20, w: 10, h: 40 },
    { x: 40, y: 20, w: 60, h: 40 },
  ]);
});

test("pure: the card goes below, then above, then inside", () => {
  const low: Rect = { x: 0, y: 700, w: 50, h: 40 };
  expect(placeCard(low, 300, 150, 390, 800, 16)).toEqual({ x: 16, y: 700 - 12 - 150 });
  const high: Rect = { x: 100, y: 10, w: 50, h: 40 };
  expect(placeCard(high, 300, 150, 1000, 800, 16)).toEqual({ x: 16, y: 62 });
  const tall: Rect = { x: 0, y: 100, w: 50, h: 600 };
  expect(placeCard(tall, 300, 150, 390, 800, 16).y).toBe(634);
});

test("the_chart_and_the_orders_sit_side_by_side_until_the_window_is_narrow", async () => {
  const wide = await openTutorial({ width: 1280, height: 900, platform: "macos" });
  const chart = wide.layout("id:tutorial-column-chart")!;
  const orders = wide.layout("id:tutorial-column-orders")!;
  expect(orders.y).toBe(chart.y);
  expect(orders.x).toBeGreaterThan(chart.x + chart.width);
  expect(wide.layout("id:tutorial-search")!.width).toBe(320);
  const narrow = await openTutorial({ width: 390, height: 700 });
  const top = narrow.layout("id:tutorial-column-chart")!;
  const below = narrow.layout("id:tutorial-column-orders")!;
  expect(below.x).toBe(top.x);
  expect(below.y).toBeGreaterThan(top.y + top.height);
});

test("the_filters_and_the_tour_button_share_the_toolbar", async () => {
  const opened = await openTutorial({ width: 1512, height: 944, platform: "macos" });
  await opened.press("role:button[Skip the tour]");
  await opened.waitFor("id:tutorial-callout", { state: "gone", timeout: 2000 });
  const middle = (selector: string) => {
    const box = opened.layout(selector)!;
    return box.y + box.height / 2;
  };
  for (const selector of ["role:switch[Only active customers]", "role:button[Export the dashboard]", "role:button[Take the tour]"]) {
    expect(Math.abs(middle(selector) - middle("id:tutorial-search"))).toBeLessThan(8);
  }
});

test("a_1200_window_keeps_the_chart_beside_the_orders", async () => {
  const opened = await openTutorial({ width: 1200, height: 800, platform: "macos" });
  const chart = opened.layout("id:tutorial-column-chart")!;
  const orders = opened.layout("id:tutorial-column-orders")!;
  expect(orders.y).toBe(chart.y);
});
