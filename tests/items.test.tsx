import { afterEach, expect, open, test, type App, type OpenOptions } from "nsh/test";
import { setEmpty, setFailEvery } from "../src/services/fakeApi";

function app(options: OpenOptions = {}): Promise<App> {
  return open("..", { clock: { time: 0 }, ...options });
}

function itemsApp(): Promise<App> {
  return open("./items_app.tsx", { clock: { time: 0 } });
}

afterEach(() => {
  setFailEvery(0);
  setEmpty(false);
});

test("a_row_opens_its_item_and_back_returns_to_the_list", async () => {
  const opened = await app();
  await opened.waitFor("text:Everything the boilerplate demonstrates, one page each.");
  await opened.press("id:page-items");
  await opened.waitFor("id:items-loading");
  await opened.waitFor("id:items-row-3");
  expect(opened.shows("Signals over snapshots")).toBe(true);

  await opened.press("id:items-row-3");
  await opened.waitUntil(() => opened.count("text:Item 3") >= 1, { timeout: 5000 });
  await opened.waitFor("id:items_detail-body");
  await opened.waitFor("text:By Alan Kay");

  await opened.back();
  await opened.waitFor("id:items_detail-body", { state: "gone", timeout: 5000 });
  await opened.waitFor("id:items-row-3");
});

test("on_a_wide_window_the_list_presents_the_item_itself", async () => {
  const opened = await app({ width: 1280, height: 800, platform: "macos" });
  await opened.waitFor("text:Everything the boilerplate demonstrates, one page each.");
  await opened.press("id:page-items");
  await opened.waitFor("id:items-row-2");
  await opened.press("id:items-row-2");
  await opened.waitFor("id:items_detail-body");
  await opened.waitFor("role:button[Back to items]");
  await opened.press("role:button[Back to items]");
  await opened.waitFor("id:items_detail-body", { state: "gone", timeout: 5000 });
  await opened.waitFor("id:items-row-2");
});

test("a_failed_load_shows_the_error_and_retry_loads_the_list", async () => {
  const opened = await itemsApp();
  await opened.waitFor("text:Couldn't load the items");
  await opened.press("role:button[Fail none]");
  await opened.press("role:button[Retry]");
  await opened.waitFor("id:items-row-1");
  await opened.waitFor("text:Couldn't load the items", { state: "gone", timeout: 1000 });
});

test("an_empty_answer_shows_the_empty_state", async () => {
  const opened = await itemsApp();
  await opened.waitFor("text:Couldn't load the items");
  await opened.press("role:button[Fail none]");
  await opened.press("role:button[Empty]");
  await opened.press("role:button[Retry]");
  await opened.waitFor("id:items-empty");
});

test("a_link_to_an_item_that_does_not_exist_says_so", async () => {
  const opened = await app({ urlScheme: "nsh-starter://items/999" });
  await opened.waitFor("text:Nothing has that id.");
});
