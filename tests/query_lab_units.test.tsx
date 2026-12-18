import { expect, test } from "nsh/test";
import { items, price, projectsOf } from "../src/showcase/query_lab/api";
import { registry, summary, type Entry } from "../src/showcase/query_lab/registry";
import { age, key } from "../src/showcase/query_lab/parts";
import { preview } from "../src/showcase/query_lab/http";

const entry = (k: string, status: Entry["status"], ageMs: number | null, hits: number): Entry => ({ key: k, status, ageMs, hits, retries: 0 });

function sample(): Entry[] {
  return [
    entry("lab::b", "failure", null, 0),
    entry("lab::a", "success", 5_000, 1),
    entry("lab::c", "loadingWithData", 9_000, 4),
    entry("other::z", "success", 1, 9),
  ];
}

const keysOf = (rows: Entry[]) => rows.map((row) => row.key).join(" ");

test("pages_number_their_items_in_order", () => {
  expect(items("Row", 1)[0]).toBe("Row 1");
  expect(items("Row", 2)).toEqual(["Row 6", "Row 7", "Row 8", "Row 9", "Row 10"]);
});

test("the_price_walk_is_deterministic_and_near_100", () => {
  expect(price(3)).toBe(price(3));
  expect(price(42)).toBeGreaterThanOrEqual(90);
  expect(price(42)).toBeLessThanOrEqual(110);
});

test("each_user_has_their_own_projects", () => {
  expect(projectsOf(1)[0]).toBe("Ada's Atlas");
  expect(projectsOf(1)).not.toEqual(projectsOf(2));
});

test("the_registry_sorts_by_each_column", () => {
  const sorted = (by: "key" | "status" | "age" | "hits") => keysOf(registry(sample(), "lab::", "none", by));
  expect(sorted("key")).toBe("lab::a lab::b lab::c");
  expect(sorted("status")).toBe("lab::c lab::a lab::b");
  expect(sorted("age")).toBe("lab::c lab::a lab::b");
  expect(sorted("hits")).toBe("lab::c lab::a lab::b");
});

test("the_filter_keeps_one_status_and_loading_covers_both", () => {
  const rows = [...sample(), entry("lab::d", "loadingEmpty", null, 0)];
  const only = (filter: "failure" | "loadingWithData" | "none") => keysOf(registry(rows, "lab::", filter, "key"));
  expect(only("failure")).toBe("lab::b");
  expect(only("loadingWithData")).toBe("lab::c lab::d");
  expect(only("none")).toBe("lab::a lab::b lab::c lab::d");
});

test("the_summary_counts_the_prefix_only", () => {
  const counted = summary(sample(), "lab::", 2);
  expect([counted.queries, counted.failed, counted.cached, counted.hits]).toEqual([3, 1, 2, 5]);
  expect(counted.mutations).toBe(2);
});

test("ages_read_in_whole_seconds", () => {
  expect(age(10_500, 1_000)).toBe("9 s ago");
  expect(age(10_500, 0)).toBe("never");
});

test("lab_keys_share_one_prefix", () => {
  expect(key(["todos"]).length).toBe(2);
  expect(key(["todos"])[0]).toBe("lab");
});

test("a_preview_pretty_prints_json_and_cuts_long_bodies", () => {
  expect(preview('{"a":1}')).toBe('{\n  "a": 1\n}');
  const long = `[${Array.from({ length: 20 }, (_, n) => n).join(",")}]`;
  const shown = preview(long);
  expect(shown.split("\n").length).toBe(9);
  expect(shown.endsWith("…")).toBe(true);
  expect(preview("plain")).toBe("plain");
});
