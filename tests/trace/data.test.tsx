import { expect, open, test } from "nsh/test";

test("a like tap and a feed scroll stay cheap", async () => {
  const app = await open("../..", { clock: {} });
  await app.press("id:page-data");
  await app.waitFor("label:Post 1, Shipping a Rust shell");
  await app.clock!.runFor(1_000);

  console.log("trace-measure: the like tap's commit lines follow");
  await app.press("role:button[Like post 2]");
  await app.clock!.runFor(400);
  expect(app.shows("role:button[Like post 2] >> text:11")).toBe(true);

  console.log("trace-measure: the scroll's commit lines follow");
  await app.scroll("id:feed-list", 4000);
  await app.clock!.runFor(1_000);
  await app.waitFor("label:Post 11, Shipping a Rust shell");

  await app.scroll("id:feed-list", -4000);
  await app.waitFor("label:Post 2, Why cells recycle");
  expect(app.shows("role:button[Like post 2] >> text:11")).toBe(true);
});
