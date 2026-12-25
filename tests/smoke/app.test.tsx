import { expect, open, test } from "nsh/test";

test("the root mounts", async () => {
  const app = await open("../..", { clock: {} });
  await app.waitFor("id:home-scroll");
  expect(app.texts()).toContain("Everything the boilerplate demonstrates, one page each.");
});

test("the shell navigates from Home", async () => {
  const app = await open("../..", { clock: {} });
  await app.press("id:page-settings");
  await app.waitFor("text:Language");
});

test("back on Home asks before exiting, on Android", async () => {
  let app;
  try {
    app = await open("../..", { clock: {}, platform: "android" });
  } catch (error) {
    if ((error as { code?: string }).code !== "ERR_NSH_TEST_UNSUPPORTED") throw error;
    return;
  }
  await app.press("id:page-settings");
  await app.waitFor("text:Language");
  await app.back();
  await app.back();
  await app.waitFor("text:Quit nsh-starter?");
  await app.press("role:button[Cancel]");
});
