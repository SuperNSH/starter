import { open, test } from "nsh/test";

const DIR = "docs/evidence/data";

async function capture(shot: () => Promise<Uint8Array>) {
  try {
    await shot();
  } catch (error) {
    if (!String(error).includes("needs a real platform")) throw error;
  }
}

test("captures the feed, a detail and the devtools", async () => {
  const app = await open("../..", { clock: {} });
  await app.press("id:page-data");
  await capture(() => app.screenshot(`${DIR}/feed-skeletons.png`));
  await app.clock!.runFor(500);
  await app.waitFor("label:Post 1, Shipping a Rust shell");
  await capture(() => app.screenshot(`${DIR}/feed-loaded.png`));

  await app.press("label:Post 3, Signals over snapshots");
  await app.clock!.runFor(500);
  await app.waitFor("text:revision 1");
  await capture(() => app.screenshot(`${DIR}/detail-loaded.png`));

  await app.press("role:button[Post]");
  await capture(() => app.screenshot(`${DIR}/detail-comment-required.png`));

  await app.back();
  await app.waitFor("label:Post 3, Signals over snapshots");

  await app.back();
  await app.press("id:page-data_devtools");
  await app.clock!.runFor(300);
  await app.waitFor("text:Fake API");
  await capture(() => app.screenshot(`${DIR}/devtools.png`));
});
