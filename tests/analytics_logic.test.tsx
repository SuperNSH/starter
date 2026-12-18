import { expect, test } from "nsh/test";
import { deltaLabel, cents, pointsLabel, niceCeiling, thousands, money } from "../src/showcase/analytics/format";
import { current, csv, DEFAULT_FILTER, DEFAULT_SORT, fixture, kpis, orders, pressed, previous, sorted, type Filter, daysOf } from "../src/showcase/analytics/model";
import { stepped } from "../src/showcase/analytics/state";
import { topChannelLabel } from "../src/showcase/analytics/charts";

test("the_refund_rate_changes_in_points_and_falling_is_good", () => {
  const refunds = kpis(orders(), DEFAULT_FILTER)[3];
  expect(refunds.points && refunds.lowerIsBetter).toBe(true);
  const rate = (rows: readonly { status: string }[]) => (rows.filter((o) => o.status === "Refunded").length / rows.length) * 100;
  const now = rate(current(orders(), DEFAULT_FILTER));
  const before = rate(previous(orders(), DEFAULT_FILTER));
  expect(refunds.delta).toBe(now - before);
  const revenue = kpis(orders(), DEFAULT_FILTER)[0];
  expect(revenue.points || revenue.lowerIsBetter).toBe(false);
});

test("the_fixture_is_the_same_every_time", () => {
  expect(fixture()).toEqual(fixture());
  expect(fixture().length > 600).toBe(true);
});

test("a_wider_range_holds_more_orders", () => {
  const count = (range: Filter["range"]) => current(orders(), { ...DEFAULT_FILTER, range }).length;
  expect(count("7d") < count("30d")).toBe(true);
  expect(count("30d") < count("90d")).toBe(true);
});

test("segments_and_search_narrow_the_orders", () => {
  const all = current(orders(), DEFAULT_FILTER);
  const europe = current(orders(), { ...DEFAULT_FILTER, region: 1 });
  const acme = current(orders(), { ...DEFAULT_FILTER, search: "acme" });
  expect(europe.every((o) => o.region === 1)).toBe(true);
  expect(acme.every((o) => o.customer === "Acme Corp")).toBe(true);
  expect(europe.length < all.length).toBe(true);
});

test("sort_toggles_direction_on_the_same_column", () => {
  const sort = pressed(DEFAULT_SORT, "amount");
  expect(sort).toEqual({ key: "amount", ascending: true });
  expect(pressed(sort, "amount").ascending).toBe(false);
  const rows = sorted(orders(), DEFAULT_FILTER, sort);
  expect(rows.every((o, i) => i === 0 || rows[i - 1].cents <= o.cents)).toBe(true);
});

test("csv_has_a_header_and_a_line_per_row", () => {
  const rows = sorted(orders(), DEFAULT_FILTER, DEFAULT_SORT);
  const text = csv(rows);
  expect(text.startsWith("order,date,customer")).toBe(true);
  expect(text.split("\n").filter((line) => line !== "").length).toBe(rows.length + 1);
});

test("kpis_carry_a_spark_per_day", () => {
  const list = kpis(orders(), DEFAULT_FILTER);
  expect(list.length).toBe(4);
  expect(list.every((k) => k.spark.length === daysOf(DEFAULT_FILTER.range))).toBe(true);
  expect(list[0].delta !== null).toBe(true);
});

test("a_step_starts_at_an_end_and_stays_inside_the_rows", () => {
  expect(stepped(null, 1, 5)).toBe(0);
  expect(stepped(null, -1, 5)).toBe(4);
  expect(stepped(2, 1, 5)).toBe(3);
  expect(stepped(4, 1, 5)).toBe(4);
  expect(stepped(0, -1, 5)).toBe(0);
  expect(stepped(3, 8, 5)).toBe(4);
  expect(stepped(1, 0, 0)).toBe(null);
});

test("numbers_format_for_reading", () => {
  expect(thousands(1_234_567)).toBe("1,234,567");
  expect(money(999.6)).toBe("$1,000");
  expect(cents(123_450)).toBe("$1,234.50");
  expect(deltaLabel(-3.25)).toBe("−3.2%");
  expect(deltaLabel(4)).toBe("+4.0%");
  expect(deltaLabel(-0.04)).toBe("+0.0%");
  expect(pointsLabel(-1.25)).toBe("−1.2 pp");
  expect(niceCeiling(3_400)).toBe(5_000);
  expect(niceCeiling(1_000)).toBe(1_000);
  expect(niceCeiling(0)).toBe(1);
});

test("no_revenue_names_no_top_channel", () => {
  expect(topChannelLabel([0, 0, 0])).toBe("No paid revenue");
  expect(topChannelLabel([1, 3, 2])).toBe("Top: Mobile");
});
