// The Rust root tested from TypeScript: `nsh test` runs this file in a
// headless runner it builds with the crate, and `open("../..")` starts the root
// (`nsh.json` "root").
import { expect, open, test } from "nsh/test";

test("the root mounts", async () => {
  const app = await open("../..", { clock: {} });
  await app.waitFor("text:Home");
  // The phone shell names the app in the system header only; Home's own
  // line is what the root drew.
  expect(app.texts()).toContain("Everything the boilerplate demonstrates, one page each.");
});

test("the shell navigates from Home", async () => {
  const app = await open("../..", { clock: {} });
  await app.press("id:page-settings");
  await app.waitFor("text:Language");
});

// Back from Home asks to exit only where the system's back leaves the app:
// Android (and a headless run as Android). Other targets refuse the
// platform, and their back is the browser's or the window's own.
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
  await app.waitFor("text:Exit nsh-starter?");
  await app.press("role:button[Cancel]");
});
