import { expect, open, test } from "nsh/test";
import type { App } from "nsh/test";
import { crashStub } from "./store/crashStub";

async function settle(app: App, ms: number): Promise<void> {
  for (let left = ms; left > 0; left -= 250) await app.clock!.runFor(Math.min(250, left));
}

function lab(): Promise<App> {
  return open("./query_lab_app.tsx", { platform: "macos", width: 1280, height: 4000, clock: {}, modules: { "starter-native": crashStub() } as never });
}

async function boot(): Promise<App> {
  const app = await lab();
  await app.waitFor("text:Stale time and refetch");
  return app;
}

function polled(app: App): number {
  const line = app.texts().find((text) => /^The server answered \d+ polls$/.test(text));
  return Number(line?.match(/\d+/)?.[0] ?? 0);
}

async function place(app: App, selector: string): Promise<number> {
  const box = await app.layout(selector);
  return box ? box.y * 10_000 + box.x : Number.NaN;
}

test("a_fresh_cache_serves_a_remount_and_a_stale_one_loads_again", async () => {
  const app = await boot();
  await settle(app, 1000);
  await app.waitFor("text:Server read #1");
  await app.press("label:Observer mounted");
  await app.waitFor("text:Server read #1", { state: "gone" });
  await app.press("label:Observer mounted");
  await settle(app, 1000);
  await app.waitFor("text:Server read #1");
  await app.waitFor("text:The server served 1 clock reads");
  await app.press("role:tab[0 s]");
  await settle(app, 1000);
  await app.waitFor("text:Server read #2");
  await app.press("label:Observer mounted");
  await app.press("label:Observer mounted");
  await settle(app, 1000);
  await app.waitFor("text:Server read #3");
});

test("data_turns_stale_after_its_stale_time", async () => {
  const app = await boot();
  await app.press("role:tab[5 s]");
  await settle(app, 1000);
  await app.waitFor("id:query_lab-stale >> text:fresh");
  await settle(app, 6000);
  await app.waitFor("id:query_lab-stale >> text:stale");
});

test("a_retry_recovers_after_n_failures", async () => {
  const app = await boot();
  await app.press("id:query_lab-failures-increment");
  await app.press("id:query_lab-failures-increment");
  await app.waitFor("text:Failures before success: 2");
  await app.press("label:Run flaky query");
  await settle(app, 5000);
  await app.waitFor("text:Succeeded on attempt 3");
  await app.waitFor("text:/^Attempt 1 failed/");
  await app.waitFor("text:/^Attempt 2 failed/");
  await app.waitFor("text:/^Attempt 3 succeeded/");
});

test("a_retry_gives_up_after_its_last_attempt", async () => {
  const app = await boot();
  for (let i = 0; i < 4; i += 1) await app.press("id:query_lab-failures-increment");
  await app.press("label:Run flaky query");
  await settle(app, 8000);
  await app.waitFor("text:Gave up: attempt 4 refused");
  expect(app.shows("text:Attempt 5 succeeded")).toBe(false);
});

test("polling_refetches_on_its_interval_until_turned_off", async () => {
  const app = await boot();
  await settle(app, 500);
  await app.waitFor("text:The server answered 1 polls");
  await app.press("label:Polling");
  await settle(app, 3500);
  const on = polled(app);
  expect(on).toBeGreaterThanOrEqual(4);
  await app.press("label:Polling");
  await settle(app, 500);
  const off = polled(app);
  await settle(app, 4000);
  expect(polled(app)).toBe(off);
});

test("the_dependent_query_waits_for_its_user", async () => {
  const app = await boot();
  await app.waitFor("text:Waiting for the user");
  await settle(app, 1000);
  await app.waitFor("text:Ada's Atlas, Ada's Beacon, Ada's Compass");
  await app.press("role:tab[Linus]");
  await app.waitFor("text:Waiting for the user");
  await settle(app, 1000);
  await app.waitFor("text:Linus's Atlas, Linus's Beacon, Linus's Compass");
});

test("pagination_keeps_the_previous_page_while_the_next_loads", async () => {
  const app = await boot();
  await settle(app, 1000);
  await app.waitFor("text:Row 1, Row 2, Row 3, Row 4, Row 5");
  await app.press("label:Next page");
  await app.waitFor("text:Showing page 1 while page 2 loads");
  expect(app.shows("text:Row 1, Row 2, Row 3, Row 4, Row 5")).toBe(true);
  await settle(app, 1000);
  await app.waitFor("text:Row 6, Row 7, Row 8, Row 9, Row 10");
  await app.waitFor("text:Page 2 of 5");
});

test("the_infinite_query_loads_more_until_the_end", async () => {
  const app = await boot();
  await settle(app, 1000);
  await app.waitFor("text:1 pages, 5 entries");
  for (let i = 0; i < 3; i += 1) {
    await app.press("label:Load more entries");
    await settle(app, 1000);
  }
  await app.waitFor("text:4 pages, 20 entries · the end");
  await app.waitFor("text:Entry 20");
  expect(await app.enabled("label:Load more entries")).toBe(false);
});

test("an_optimistic_add_rolls_back_when_the_server_refuses", async () => {
  const app = await boot();
  await settle(app, 1000);
  await app.waitFor("text:Write the brief");
  await app.press("label:Force failure");
  await app.type("label:New todo", "Ship it");
  await app.press("label:Add todo");
  await app.waitFor("text:Ship it");
  await app.waitFor("id:query_lab-mutation >> text:Saving");
  await settle(app, 2000);
  await app.waitFor("text:Rolled back: the server refused “Ship it”");
  expect(app.shows("text:Ship it")).toBe(false);
  expect(app.shows("text:Write the brief")).toBe(true);
});

test("an_optimistic_add_is_kept_when_the_server_accepts", async () => {
  const app = await boot();
  await settle(app, 1000);
  await app.type("label:New todo", "Ship it");
  await app.press("label:Add todo");
  await app.waitFor("text:Saving");
  await settle(app, 2000);
  await app.waitFor("text:Mutation saved");
  await app.waitFor("text:Ship it");
  expect(app.shows("text:Saving")).toBe(false);
});

test("invalidation_refetches_the_shown_details", async () => {
  const app = await boot();
  await app.press("label:Item 2");
  await settle(app, 1000);
  await app.waitFor("text:Item 2, read #1");
  await app.press("label:Invalidate details");
  await settle(app, 1000);
  await app.waitFor("text:Item 2, read #2");
});

test("a_hover_prefetches_so_the_press_shows_at_once", async () => {
  const app = await boot();
  await app.hover("label:Item 3");
  await settle(app, 1000);
  await app.waitFor("text:Item 3 · cached");
  await app.waitFor("text:The server read 2 details");
  await app.press("label:Item 3");
  await app.waitFor("text:Item 3, read #1");
  await settle(app, 1000);
  await app.waitFor("text:The server read 2 details");
});

test("cancel_drops_a_running_load", async () => {
  const app = await boot();
  await app.press("label:Start slow load");
  await settle(app, 1000);
  await app.waitFor("text:Loading for 1 s");
  await app.press("label:Cancel slow load");
  await app.waitFor("id:query_lab-cancel >> text:Cancelled");
  await settle(app, 4000);
  await app.waitFor("text:Loads the server finished: 0");
  await app.waitFor("text:No report yet");
});

test("the_inspector_lists_keys_and_removes_one", async () => {
  const app = await boot();
  await settle(app, 1000);
  await app.waitFor("text:lab::todos");
  await app.waitFor("text:lab::feed");
  await app.waitFor("text:lab::clock::30s");
  await app.press("label:Item 1");
  await settle(app, 1000);
  await app.waitFor("text:lab::detail::1");
  await app.press("label:Remove lab::detail::1");
  await app.waitFor("text:lab::detail::1", { state: "gone" });
  await app.waitFor("text:Item 1");
});

test("the_devtools_count_filter_and_sort_the_registry", async () => {
  const app = await boot();
  for (let i = 0; i < 4; i += 1) await app.press("id:query_lab-failures-increment");
  await app.press("label:Run flaky query");
  await settle(app, 8000);
  await app.waitFor("text:Gave up: attempt 4 refused");
  await app.waitFor("id:query_lab-failed >> text:1");
  await app.waitFor("id:query_lab-fetching >> text:0");
  const flaky = "id:query_lab-registry >> text:lab::flaky";
  const todos = "id:query_lab-registry >> text:lab::todos";
  expect(await place(app, flaky)).toBeLessThan(await place(app, todos));
  await app.press("role:tab[Status]");
  expect(await place(app, flaky)).toBeGreaterThan(await place(app, todos));
  await app.press("label:Show failed");
  await app.waitFor(todos, { state: "gone" });
  await app.waitFor(flaky);
  await app.press("label:Show success");
  await app.waitFor(flaky, { state: "gone" });
  await app.waitFor(todos);
  await app.press("label:Show all statuses");
  await app.waitFor(flaky);
});

test("the_devtools_list_mutations_and_the_bulk_actions_clear_them", async () => {
  const app = await boot();
  await settle(app, 1000);
  await app.waitFor("id:query_lab-mutation-log >> text:anonymous: idle, 0 retries");
  await app.type("label:New todo", "Ship it");
  await app.press("label:Add todo");
  await settle(app, 2000);
  await app.waitFor("text:Mutation saved");
  await app.waitFor("id:query_lab-mutations >> text:1");
  await app.waitFor("id:query_lab-mutation-log >> text:/succeeded, 0 retries$/");
  await app.press("label:Reset all lab keys");
  await app.waitFor("id:query_lab-mutation-log >> text:No mutation cached");
  await app.waitFor("id:query_lab-mutations >> text:0");
  await app.press("label:Cancel all lab loads");
  await app.press("label:Invalidate all lab keys");
  await settle(app, 1000);
  await app.waitFor("text:lab::todos");
  await app.press("label:Remove all lab keys");
  await app.waitFor("text:lab::todos", { state: "gone" });
  await app.waitFor("id:query_lab-total >> text:0");
});

test("the_http_card_fetches_through_the_seam_and_shows_failures", async () => {
  const app = await boot();
  await app.waitFor("id:query_lab-http >> text:Not fetched yet");
  await app.press("label:Fetch JSON");
  await settle(app, 100);
  await app.waitFor("id:query_lab-http >> text:HTTP 200 · 55 bytes");
  await app.waitFor("id:query_lab-http >> text:/\"author\": \"Yours Truly\"/");
  await app.press("label:Fetch a failing status");
  await settle(app, 100);
  await app.waitFor("id:query_lab-http >> text:Failed: HTTP 500 from https://httpbin.org/status/500");
  await app.press("label:Fetch a UUID");
  await settle(app, 100);
  await app.waitFor("id:query_lab-http >> text:Failed: network: The request could not be made");
});

test("a_remounted_mutation_card_leaves_one_idle_row", async () => {
  const app = await open("./query_lab_remount_app.tsx", { width: 900, height: 1400, clock: {}, modules: { "starter-native": crashStub() } as never });
  await app.waitFor("text:Toggle card");
  await settle(app, 1000);
  const cached = (n: number) => app.count(`id:query_lab-mutations >> text:${n}`);
  expect(cached(1)).toBe(1);
  await app.press("text:Toggle card");
  await settle(app, 500);
  expect(cached(0)).toBe(1);
  await app.press("text:Toggle card");
  await settle(app, 1000);
  expect(cached(1)).toBe(1);
  expect(cached(2)).toBe(0);
  await app.press("text:Toggle card");
  await settle(app, 500);
  await app.press("text:Toggle card");
  await settle(app, 1000);
  expect(cached(1)).toBe(1);
  expect(cached(2)).toBe(0);
});
