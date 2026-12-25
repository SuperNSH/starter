import { expect, open, test } from "nsh/test";
import type { App } from "nsh/test";
import { crashStub } from "./store/crashStub";

async function settle(app: App): Promise<void> {
  for (let left = 2000; left > 0; left -= 250) await app.clock!.runFor(250);
}

async function runFor(app: App, ms: number): Promise<void> {
  for (let left = ms; left > 0; left -= 250) await app.clock!.runFor(Math.min(250, left));
}

async function back(app: App): Promise<void> {
  await app.press("role:button[Back]");
  await app.waitFor("id:data-item-scroll", { state: "gone", timeout: 5000 });
}

function dataApp(): Promise<App> {
  return open("./data_app.tsx", { clock: {}, modules: { "starter-native": crashStub() } as never });
}

function feedOnly(): Promise<App> {
  return open("./data_feed_app.tsx", { clock: {}, modules: { "starter-native": crashStub() } as never });
}

test("pagination_loads_more_pages", async () => {
  const app = await dataApp();
  await app.waitFor("label:Post 1, Shipping a Rust shell");
  await settle(app);
  expect(app.count("label:Post 11, Shipping a Rust shell")).toBe(0);
  await app.scroll("id:feed-list", 4000);
  await settle(app);
  await app.waitFor("label:Post 11, Shipping a Rust shell");
  await app.scroll("id:feed-list", 8000);
  await settle(app);
  await app.waitFor("label:Post 21, Shipping a Rust shell");
  await app.scroll("id:feed-list", 8000);
  await settle(app);
  expect(app.shows("text:You're all caught up")).toBe(true);
});

test("an_optimistic_like_rolls_back_when_the_write_fails", async () => {
  const app = await dataApp();
  await app.waitFor("label:Post 1, Shipping a Rust shell");
  await settle(app);
  await app.waitFor("role:button[Like post 1] >> text:3");
  await app.nativeEvent("id:devtools-failures", "change", { index: 2 });
  await app.press("role:button[Like post 1]");
  await app.waitFor("role:button[Like post 1] >> text:2");
  await settle(app);
  await app.waitFor("role:button[Like post 1] >> text:3");
  expect(app.count("role:button[Like post 1] >> text:2")).toBe(0);
});

test("the_offline_banner_shows_and_writes_fail_while_offline", async () => {
  const app = await dataApp();
  await app.waitFor("label:Post 1, Shipping a Rust shell");
  await settle(app);
  await app.waitFor("role:button[Like post 2] >> text:10");
  await app.press("role:switch[Offline]");
  await app.waitFor("text:Offline — requests fail until you turn the switch back");
  await app.press("role:button[Like post 2]");
  await settle(app);
  await app.waitFor("role:button[Like post 2] >> text:10");
  await app.press("role:switch[Offline]");
  await app.waitFor("text:Offline — requests fail until you turn the switch back", { state: "gone" });
});

test("comments_still_loading_are_not_called_empty", async () => {
  const app = await dataApp();
  await app.waitFor("label:Post 3, Signals over snapshots");
  await settle(app);
  await app.press("label:Post 3, Signals over snapshots");
  expect(app.count("id:data-item-scroll")).toBe(1);
  expect(app.count("id:data-item-scroll >> text:No comments yet")).toBe(0);
  await settle(app);
  await app.waitFor("text:2 comments");
});

test("posting_a_comment_invalidates_the_detail_queries", async () => {
  const app = await dataApp();
  await app.waitFor("label:Post 3, Signals over snapshots");
  await settle(app);
  await app.press("label:Post 3, Signals over snapshots");
  await app.waitFor("text:revision 1");
  await app.waitFor("text:2 comments");
  await app.type("label:Say something about this post", "Nice post");
  await app.press("role:button[Post]");
  await settle(app);
  await app.waitFor("text:Nice post");
  await app.waitFor("text:3 comments");
  await app.waitFor("text:revision 2");
  expect(await app.value("label:Say something about this post")).toBe("");
  await back(app);
  await app.waitFor("label:Post 3, Signals over snapshots");
  await app.waitFor("text:3 comments");
});

test("a_stale_detail_serves_its_cache_and_then_revalidates", async () => {
  const app = await dataApp();
  await app.waitFor("label:Post 4, The five-minute query");
  await settle(app);
  await app.press("label:Post 4, The five-minute query");
  await app.waitFor("text:revision 1");
  await back(app);
  await app.press("label:Post 4, The five-minute query");
  await app.waitFor("text:revision 1");
  expect(app.count("text:Refreshing…")).toBe(0);
  expect(app.count("text:/^3 requests/")).toBe(1);
  await runFor(app, 3000);
  await back(app);
  await app.press("label:Post 4, The five-minute query");
  await app.waitFor("text:revision 1");
  expect(app.shows("text:Refreshing…")).toBe(true);
  expect(app.shows("text:revision 1")).toBe(true);
  await runFor(app, 500);
  await app.waitFor("text:revision 2");
});

test("retry_recovers_a_failed_feed", async () => {
  const app = await dataApp();
  await app.waitFor("label:Post 1, Shipping a Rust shell");
  await settle(app);
  await app.nativeEvent("id:devtools-failures", "change", { index: 2 });
  await app.press("text:Remount feed");
  await settle(app);
  await app.waitFor("text:Couldn't load the feed");
  await app.waitFor("text:Try again");
  await app.nativeEvent("id:devtools-failures", "change", { index: 0 });
  await app.press("text:Try again");
  await settle(app);
  await app.waitFor("label:Post 1, Shipping a Rust shell");
});

test("the_devtools_list_the_keys_the_feature_loaded", async () => {
  const app = await dataApp();
  await app.waitFor("label:Post 1, Shipping a Rust shell");
  await settle(app);
  await app.waitFor("text:feed");
  expect(app.shows("text:10 posts, more true")).toBe(true);
  expect(app.shows("text:loaded")).toBe(true);
  await app.press("label:Post 1, Shipping a Rust shell");
  await settle(app);
  await app.waitFor("text:post, 1");
  await app.waitFor("text:comments, 1");
  await app.waitFor("text:/rev 1, 3 likes/");
});

test("a_post_card_holds_its_author_text_and_actions", async () => {
  const app = await dataApp();
  await app.waitFor("label:Post 2, Why cells recycle");
  await settle(app);
  const card = app.layout("id:data-post-2")!;
  const author = app.layout("id:data-post-2 >> text:Grace Hopper")!;
  const title = app.layout("id:data-post-2 >> text:Why cells recycle")!;
  const like = app.layout("role:button[Like post 2]")!;
  const comment = app.layout("role:button[Comment on post 2]")!;
  expect(author.y + author.height).toBeLessThanOrEqual(title.y);
  for (const action of [like, comment]) {
    expect(action.y).toBeGreaterThanOrEqual(title.y + title.height);
    expect(action.y + action.height).toBeLessThanOrEqual(card.y + card.height);
    expect(action.x).toBeGreaterThanOrEqual(card.x);
    expect(action.x + action.width).toBeLessThanOrEqual(card.x + card.width);
  }
  await app.press("role:button[Like post 2]");
  await settle(app);
  await app.waitFor("role:button[Like post 2] >> text:11");
  expect(app.count("id:data-item-scroll")).toBe(0);
  await app.press("role:button[Comment on post 2]");
  await app.waitFor("id:data-item-scroll");
});

test("the_feed_banner_shows_when_the_device_is_offline", async () => {
  const app = await feedOnly();
  await app.waitFor("label:Post 1, Shipping a Rust shell");
  expect(app.count("text:/^Offline/")).toBe(0);
  await app.setNetworkState({ kind: "none" });
  await app.waitFor("text:Offline — the device has no network connection");
});

test("a_pull_to_refresh_refetches_the_feed", async () => {
  const app = await dataApp();
  await app.waitFor("label:Post 1, Shipping a Rust shell");
  await settle(app);
  const requests = () => Number(app.texts().find((text) => /^\d+ requests,/.test(text))?.match(/^(\d+) requests/)?.[1] ?? Number.NaN);
  const before = requests();
  await app.drag("id:feed-list", { y: 300 });
  await settle(app);
  expect(requests()).toBe(before + 1);
  await app.waitFor("label:Post 1, Shipping a Rust shell");
});

async function wideData(): Promise<App> {
  const app = await open("..", { width: 1280, height: 800, platform: "macos", clock: {}, modules: { "starter-native": crashStub() } as never });
  await settle(app);
  await app.press("id:page-data");
  await settle(app);
  return app;
}

test("on_a_wide_window_the_open_post_sits_beside_the_feed", async () => {
  const app = await wideData();
  await app.waitFor("id:data_item-body >> text:Shipping a Rust shell");
  const card = app.layout("id:data-post-1")!;
  const body = app.layout("id:data_item-body")!;
  expect(body.x).toBeGreaterThan(card.x + card.width);
  await app.press("role:button[Comment on post 3]");
  await settle(app);
  await app.waitFor("id:data_item-body >> text:Signals over snapshots");
  await app.waitFor("id:data_item-body >> text:2 comments");
  expect(app.count("id:data-item-scroll")).toBe(1);
  expect(app.count("id:data-post-1")).toBe(1);
});

test("a_like_in_the_feed_reaches_the_open_post", async () => {
  const app = await wideData();
  await app.waitFor("id:data_item-body >> role:button[Like post 1] >> text:3");
  await app.press("id:data-post-1 >> role:button[Like post 1]");
  await app.waitFor("id:data_item-body >> role:button[Like post 1] >> text:2");
  await settle(app);
  await app.waitFor("id:data_item-body >> role:button[Like post 1] >> text:2");
});
