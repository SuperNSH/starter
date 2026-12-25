import { expect, open, test, type App } from "nsh/test";
import { cents, DEFAULT_FILTER, DEFAULT_SORT, kpis, orders, sorted, type Filter, type Sort } from "../src/showcase/analytics/model";

function app(width = 1024, platform: "ios" | "macos" = "ios"): Promise<App> {
  return open("./analytics_app.tsx", { width, height: 1600, clock: { time: 0 }, platform });
}

function rows(filter: Filter, sort: Sort): number[] {
  return sorted(orders(), filter, sort).map((o) => o.id);
}

function kpi(filter: Filter, at: number): string {
  return kpis(orders(), filter)[at].value;
}

async function loaded(width = 1024, platform: "ios" | "macos" = "ios"): Promise<App> {
  const opened = await app(width, platform);
  await opened.waitFor("text:Revenue");
  return opened;
}

const RANGE = ["7d", "30d", "90d"];
const PREVIEW = ["Live", "Loading", "Empty", "Error"];
const DENSITY = ["Compact", "Comfortable"];

function choose(app: App, id: string, labels: string[], label: string): Promise<void> {
  expect(app.nativeProps(id)?.props).toMatchObject({ items: labels });
  return app.nativeEvent(id, "change", { index: labels.indexOf(label) });
}

const chooseRange = (app: App, label: string) => choose(app, "id:analytics-range", RANGE, label);
const choosePreview = (app: App, label: string) => choose(app, "id:analytics-preview", PREVIEW, label);
const chooseDensity = (app: App, label: string) => choose(app, "id:analytics-density", DENSITY, label);

test("the_page_opens_with_the_default_range", async () => {
  const opened = await loaded();
  await opened.waitFor(`text:${kpi(DEFAULT_FILTER, 0)}`);
  await opened.waitFor(`text:${kpi(DEFAULT_FILTER, 1)}`);
  const first = rows(DEFAULT_FILTER, DEFAULT_SORT)[0];
  await opened.waitFor(`label:Order ${first}`);
});

test("a_range_change_recomputes_the_kpis", async () => {
  const opened = await loaded();
  const week: Filter = { ...DEFAULT_FILTER, range: "7d" };
  const ordersWeek = kpi(week, 1);
  expect(ordersWeek).not.toBe(kpi(DEFAULT_FILTER, 1));
  await chooseRange(opened, "7d");
  await opened.waitFor(`id:analytics-kpi-orders >> text:${ordersWeek}`);
  const quarter: Filter = { ...DEFAULT_FILTER, range: "90d" };
  await chooseRange(opened, "90d");
  await opened.waitFor(`id:analytics-kpi-revenue >> text:${kpi(quarter, 0)}`);
});

test("search_narrows_the_kpis_and_the_table", async () => {
  const opened = await loaded();
  await opened.type("label:Search orders", "Acme");
  const acme: Filter = { ...DEFAULT_FILTER, search: "Acme" };
  await opened.waitFor(`id:analytics-kpi-orders >> text:${kpi(acme, 1)}`);
  const ids = rows(acme, DEFAULT_SORT);
  await opened.waitFor(`label:Order ${ids[0]}`);
  const other = rows(DEFAULT_FILTER, DEFAULT_SORT).find((id) => !ids.includes(id));
  if (other === undefined) throw new Error("every order is an Acme order");
  expect(opened.count(`label:Order ${other}`)).toBe(0);
});

test("a_header_press_sorts_and_a_second_flips_the_order", async () => {
  const opened = await loaded();
  const cheapest = rows(DEFAULT_FILTER, { key: "amount", ascending: true })[0];
  await opened.press("label:Sort by Amount");
  await opened.waitFor(`label:Order ${cheapest}`);
  await opened.waitFor("role:button[Sort by Amount]");
  const dearest = rows(DEFAULT_FILTER, { key: "amount", ascending: false })[0];
  await opened.press("label:Sort by Amount");
  await opened.waitFor(`label:Order ${dearest}`);
  await opened.waitFor("role:button[Sort by Amount]");
  expect(opened.count(`label:Order ${cheapest}`)).toBe(0);
});

test("the_pager_moves_through_the_rows", async () => {
  const opened = await loaded();
  const ids = rows(DEFAULT_FILTER, DEFAULT_SORT);
  await opened.waitFor(`text:Showing 1–8 of ${ids.length}`);
  expect(opened.enabled("label:Previous page")).toBe(false);
  await opened.press("label:Next page");
  await opened.waitFor(`text:Showing 9–16 of ${ids.length}`);
  await opened.waitFor(`label:Order ${ids[8]}`);
  expect(opened.count(`label:Order ${ids[0]}`)).toBe(0);
  await chooseRange(opened, "7d");
  await opened.waitFor("text:/^Showing 1–/");
});

test("a_row_press_opens_its_detail_sheet", async () => {
  const opened = await loaded();
  const id = rows(DEFAULT_FILTER, DEFAULT_SORT)[2];
  const order = orders().find((o) => o.id === id);
  if (order === undefined) throw new Error("the row has no order");
  await opened.press(`label:Order ${id}`);
  await opened.waitFor(`text:Order #${id}`);
  await opened.waitFor(`text:${cents(order.cents)}`);
  await opened.waitFor("label:Customer order history");
  await opened.press("id:sheet-close");
  await opened.waitFor(`text:Order #${id}`, { state: "gone", timeout: 2000 });
});

test("the_previews_force_loading_and_error_and_retry_recovers", async () => {
  const opened = await loaded();
  await choosePreview(opened, "Loading");
  await opened.waitFor("id:analytics-loading");
  expect(opened.enabled("label:Export CSV")).toBe(false);
  await choosePreview(opened, "Error");
  await opened.waitFor("text:Could not load analytics");
  await opened.press("text:Try again");
  await opened.waitFor("id:analytics-loading");
  await opened.clock!.runFor(1000);
  await opened.waitFor("id:analytics-kpi-revenue");
});

test("an_empty_result_offers_to_clear_the_filters", async () => {
  const opened = await loaded();
  await opened.type("label:Search orders", "nobody");
  await opened.waitFor("text:No orders match");
  await opened.press("text:Clear filters");
  await opened.waitFor("id:analytics-kpi-revenue");
  await choosePreview(opened, "Empty");
  await opened.waitFor("id:analytics-empty");
});

test("export_copies_the_filtered_rows_as_csv", async () => {
  const opened = await loaded();
  await chooseRange(opened, "7d");
  await opened.press("label:Export CSV");
  const week: Filter = { ...DEFAULT_FILTER, range: "7d" };
  const count = rows(week, DEFAULT_SORT).length;
  await opened.waitFor(`text:Copied ${count} rows as CSV`);
  const csv = opened.clipboard() ?? "";
  expect(csv.startsWith("order,date,customer")).toBe(true);
  expect(csv.split("\n").filter((line) => line !== "").length).toBe(count + 1);
});

test("a_phone_width_keeps_the_identifying_columns", async () => {
  const opened = await loaded(390);
  await opened.waitFor("label:Sort by Amount");
  await opened.waitUntil(() => opened.count("label:Sort by Region") === 0, { timeout: 2000 });
  const wide = await loaded(1024);
  await wide.waitFor("label:Sort by Region");
});

test("the_density_switch_changes_the_row_height", async () => {
  const opened = await loaded();
  const first = rows(DEFAULT_FILTER, DEFAULT_SORT)[0];
  const row = `label:Order ${first}`;
  const height = (): number => opened.layout(row)?.height ?? 0;
  const comfortable = height();
  await chooseDensity(opened, "Compact");
  await opened.clock!.runFor(50);
  const compact = height();
  expect(compact).toBeLessThan(comfortable);
  await chooseDensity(opened, "Comfortable");
  await opened.clock!.runFor(50);
  expect(height()).toBe(comfortable);
});

test("arrow_keys_move_the_highlight_and_return_opens_it", async () => {
  const opened = await loaded(1024, "macos");
  const ids = rows(DEFAULT_FILTER, DEFAULT_SORT);
  const order = (at: number) => `label:Order ${ids[at]}`;
  const sheet = (at: number) => `text:Order #${ids[at]}`;
  await opened.press(order(0));
  await opened.waitFor(sheet(0));
  await opened.keyboard.press("escape");
  await opened.waitFor(sheet(0), { state: "gone", timeout: 2000 });
  expect(opened.accessibility(order(0))?.selected).toBe(true);
  await opened.keyboard.press("down");
  await opened.keyboard.press("down");
  expect(opened.accessibility(order(2))?.selected).toBe(true);
  expect(opened.accessibility(order(0))?.selected).toBe(false);
  await opened.keyboard.press("enter");
  await opened.waitFor(sheet(2));
  await opened.keyboard.press("escape");
  await opened.waitFor(sheet(2), { state: "gone", timeout: 2000 });
  await opened.keyboard.press("pagedown");
  await opened.waitFor("text:/^Showing 9–/");
  expect(opened.accessibility(order(10))?.selected).toBe(true);
  await opened.keyboard.press("escape");
  expect(opened.accessibility(order(10))?.selected).toBe(false);
});

test("a_wide_window_lines_up_the_metrics_and_the_charts", async () => {
  const opened = await loaded(1280);
  const tiles = ["revenue", "orders", "aov", "refunds"].map((key) => opened.layout(`id:analytics-kpi-${key}`)!);
  for (const tile of tiles) expect(tile.y).toBe(tiles[0].y);
  const charts = ["revenue", "by_channel", "by_region"].map((key) => opened.layout(`id:analytics-chart-${key}`)!);
  for (const chart of charts) {
    expect(chart.y).toBe(charts[0].y);
    expect(chart.height).toBe(charts[0].height);
  }
  expect(opened.layout("id:analytics-search")!.width).toBeLessThanOrEqual(320);
});

test("the_table_columns_share_the_spare_width", async () => {
  const opened = await loaded(1280, "macos");
  await opened.waitFor("label:Sort by Region");
  const x = (title: string) => opened.layout(`label:Sort by ${title}`)!.x;
  expect(x("Date") - x("Order")).toBeGreaterThan(100);
  expect(x("Region") - x("Customer")).toBeLessThan(360);
});

test("a_narrower_window_pairs_the_two_small_charts", async () => {
  const opened = await loaded(964, "macos");
  const [revenue, channel, region] = ["revenue", "by_channel", "by_region"].map((key) => opened.layout(`id:analytics-chart-${key}`)!);
  expect(channel.y).toBeGreaterThan(revenue.y);
  expect(region.y).toBe(channel.y);
});
