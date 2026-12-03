import { open, test } from "nsh/test";

const OUT = "docs/evidence/forms";
const SCROLL_VIEW = "id:forms-scroll";
const PHONE_STEP = 640;
const DESKTOP_STEP = 620;
const PHONE_STOPS = 5;
const DESKTOP_STOPS = 4;
const TEST_TIMEOUT = 300_000;

type FormsApp = Awaited<ReturnType<typeof open>>;

async function capture(app: FormsApp, path: string) {
  try {
    await app.screenshot(`${OUT}/${path}`);
  } catch (error) {
    console.log(`skipped ${path}: ${error}`);
  }
}

test("sign-up sweep and errors, then settings, light, phone", async () => {
  const app = await open("../..", { colorScheme: "light" });
  await app.press("id:page-forms");
  await app.waitFor("text:Create account");
  await capture(app, "sign-up-fresh-light.png");
  for (let stop = 1; stop < PHONE_STOPS; stop += 1) {
    try {
      await app.scroll(SCROLL_VIEW, PHONE_STEP);
    } catch {
    }
    await capture(app, `sign-up-controls-${String(stop).padStart(2, "0")}-light.png`);
  }

  await app.press("text:Create account");
  await app.waitFor("text:Enter your email");
  await capture(app, "sign-up-errors-light.png");

  await app.press("text:App settings");
  await app.waitFor("text:Save settings");
  await capture(app, "settings-light.png");
}, TEST_TIMEOUT);

test("sign-up sweep and errors, then settings, dark, phone", async () => {
  const app = await open("../..", { colorScheme: "dark" });
  await app.press("id:page-forms");
  await app.waitFor("text:Create account");
  await capture(app, "sign-up-fresh-dark.png");
  for (let stop = 1; stop < PHONE_STOPS; stop += 1) {
    try {
      await app.scroll(SCROLL_VIEW, PHONE_STEP);
    } catch {
    }
    await capture(app, `sign-up-controls-${String(stop).padStart(2, "0")}-dark.png`);
  }

  await app.press("text:Create account");
  await app.waitFor("text:Enter your email");
  await capture(app, "sign-up-errors-dark.png");

  await app.press("text:App settings");
  await app.waitFor("text:Save settings");
  await capture(app, "settings-dark.png");
}, TEST_TIMEOUT);

test("sign-up sweep and errors, then settings, light, desktop", async () => {
  const app = await open("../..", { colorScheme: "light", width: 1280, height: 800 });
  await app.press("id:page-forms");
  await app.waitFor("text:Create account");
  await capture(app, "sign-up-desktop-fresh-light.png");
  for (let stop = 1; stop < DESKTOP_STOPS; stop += 1) {
    try {
      await app.scroll(SCROLL_VIEW, DESKTOP_STEP);
    } catch {
    }
    await capture(app, `sign-up-desktop-controls-${String(stop).padStart(2, "0")}-light.png`);
  }

  await app.press("text:Create account");
  await app.waitFor("text:Enter your email");
  await capture(app, "sign-up-desktop-errors-light.png");

  await app.press("text:App settings");
  await app.waitFor("text:Save settings");
  await capture(app, "settings-desktop-light.png");
}, TEST_TIMEOUT);

test("sign-up sweep and errors, then settings, dark, desktop", async () => {
  const app = await open("../..", { colorScheme: "dark", width: 1280, height: 800 });
  await app.press("id:page-forms");
  await app.waitFor("text:Create account");
  await capture(app, "sign-up-desktop-fresh-dark.png");
  for (let stop = 1; stop < DESKTOP_STOPS; stop += 1) {
    try {
      await app.scroll(SCROLL_VIEW, DESKTOP_STEP);
    } catch {
    }
    await capture(app, `sign-up-desktop-controls-${String(stop).padStart(2, "0")}-dark.png`);
  }

  await app.press("text:Create account");
  await app.waitFor("text:Enter your email");
  await capture(app, "sign-up-desktop-errors-dark.png");

  await app.press("text:App settings");
  await app.waitFor("text:Save settings");
  await capture(app, "settings-desktop-dark.png");
}, TEST_TIMEOUT);
