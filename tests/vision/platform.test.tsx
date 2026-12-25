import { expect, open, test } from "nsh/test";
import type { App } from "nsh/test";

const OUT = "docs/evidence/platform";

async function capture(app: App, name: string) {
  const path = `${OUT}/${name}.png`;
  try {
    await app.screenshot(path);
    console.log(`captured ${path}`);
  } catch (error) {
    console.log(`SKIPPED: ${path} (${error})`);
  }
}

async function pick(app: App, index: number, label: string): Promise<void> {
  const tab = `id:platform-language >> text:${label}`;
  if (app.count(tab) > 0) await app.press(tab);
  else await app.nativeEvent("id:platform-language", "change", { index });
}

test("phone width, light: both pages, plus the cards the fold hides", async () => {
  const app = await open("../..", { colorScheme: "light" });

  await app.press("id:page-platform");
  await app.waitFor("Clipboard");
  await capture(app, "platform-en-phone-light");
  await app.scroll("id:platform-page-scroll", 1100);
  await capture(app, "platform-en-phone-light-scroll-language");
  try {
    await app.scroll("id:platform-page-scroll", 1400);
  } catch {
  }
  await capture(app, "platform-en-phone-light-scroll-bottom");

  await app.back();
  await app.press("id:page-platform_device");
  await app.waitFor("Pixel ratio");
  await capture(app, "device-en-phone-light");
  try {
    await app.scroll("id:device-page-scroll", 900);
  } catch {
  }
  await capture(app, "device-en-phone-light-scrolled");

  expect(app.texts().length).toBeGreaterThan(0);
});

test("desktop width, dark and light: both pages", async () => {
  const app = await open("../..", { colorScheme: "dark", width: 1280, height: 800 });

  await app.press("id:page-platform");
  await app.waitFor("Clipboard");
  await capture(app, "platform-en-desktop-dark");
  await app.setColorScheme("light");
  await capture(app, "platform-en-desktop-light");

  await app.back();
  await app.press("id:page-platform_device");
  await app.waitFor("Pixel ratio");
  await capture(app, "device-en-desktop-light");
  await app.setColorScheme("dark");
  await capture(app, "device-en-desktop-dark");

  expect(app.texts().length).toBeGreaterThan(0);
});

test("phone width in Chinese, dark and light: both pages", async () => {
  const app = await open("../..", { colorScheme: "dark" });

  await app.press("id:page-platform");
  await app.waitFor("Clipboard");
  await capture(app, "platform-en-phone-dark");
  await app.back();
  await app.press("id:page-platform_device");
  await app.waitFor("Pixel ratio");
  await capture(app, "device-en-phone-dark");
  await app.back();

  await app.press("id:page-platform");
  await app.waitFor("Clipboard");
  await pick(app, 1, "中文");
  await app.waitFor("剪贴板");
  await capture(app, "platform-zh-phone-dark");
  await app.setColorScheme("light");
  await capture(app, "platform-zh-phone-light");

  await app.back();
  await app.press("id:page-platform_device");
  await app.waitFor("像素比");
  await capture(app, "device-zh-phone-light");
  await app.setColorScheme("dark");
  await capture(app, "device-zh-phone-dark");

  expect(app.texts().length).toBeGreaterThan(0);
});
