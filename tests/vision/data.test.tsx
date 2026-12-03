import { open, test } from "nsh/test";

const DIR = "docs/evidence/data";

test("captures the feed, a detail and the devtools", async () => {
  const app = await open("../..", { clock: {} });
  await app.press("id:page-data");
  await app.screenshot(`${DIR}/feed-skeletons.png`);
  await app.clock!.runFor(500);
  await app.waitFor("label:Post 1, Shipping a Rust shell");
  await app.screenshot(`${DIR}/feed-loaded.png`);

  await app.press("label:Post 3, Signals over snapshots");
  await app.clock!.runFor(500);
  await app.waitFor("text:revision 1");
  await app.screenshot(`${DIR}/detail-loaded.png`);

  await app.press("role:button[Post]");
  await app.screenshot(`${DIR}/detail-comment-required.png`);

  await app.back();
  await app.waitFor("label:Post 3, Signals over snapshots");

  await app.back();
  await app.press("id:page-data_devtools");
  await app.clock!.runFor(300);
  await app.waitFor("text:Fake API");
  await app.screenshot(`${DIR}/devtools.png`);
});
