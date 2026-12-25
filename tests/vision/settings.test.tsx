import { open, test } from "nsh/test";
import type { App } from "nsh/test";

const OUT = "docs/evidence/project/vision";
const TEST_TIMEOUT = 180_000;
const TO_BOTTOM = 700;

async function capture(app: App, name: string): Promise<void> {
  await app.wait(400);
  try {
    await app.screenshot(`${OUT}/${name}.png`);
  } catch (error) {
    if (!String(error).includes("needs a real platform")) throw error;
  }
}

async function pick(app: App, index: number, label: string): Promise<void> {
  const tab = `id:settings-language >> text:${label}`;
  if (app.count(tab) > 0) await app.press(tab);
  else await app.nativeEvent("id:settings-language", "change", { index });
}

async function openAt(scheme: "light" | "dark", desktop: boolean): Promise<App | null> {
  if (!desktop) return open("../vision_app.tsx", { colorScheme: scheme });
  try {
    return await open("../vision_app.tsx", { colorScheme: scheme, width: 1280, height: 800 });
  } catch (error) {
    if ((error as { code?: string }).code !== "ERR_NSH_TEST_UNSUPPORTED") throw error;
    console.log("skipped: this target has no desktop width");
    return null;
  }
}

const HOME_INDEX: Record<string, number> = {
  "page-data_devtools": 4,
  "page-items": 12,
  "page-settings": 13,
  "page-sign_in": 16,
};

async function openFromHome(app: App, id: string): Promise<void> {
  try {
    const index = HOME_INDEX[id];
    if (index > 2) await app.scroll("id:home-scroll", index * 90 - 250);
  } catch {
  }
  await app.press(`id:${id}`);
}

async function openSettings(app: App): Promise<void> {
  await app.waitFor("text:Everything the boilerplate demonstrates, one page each.");
  await openFromHome(app, "page-settings");
  await app.waitFor("id:settings-scroll");
}

async function backToSettings(app: App): Promise<void> {
  await app.back();
  await app.wait(400);
  if (app.count("id:settings-scroll") === 0) await app.press("id:page-settings >> nth=0");
  await app.waitFor("id:settings-scroll");
}

async function bottom(app: App): Promise<void> {
  try {
    await app.scroll("id:settings-scroll", TO_BOTTOM);
  } catch {
  }
}

for (const desktop of [false, true]) {
  const width = desktop ? "desktop" : "phone";
  for (const scheme of ["light", "dark"] as const) {
    test(`settings, ${scheme}, ${width}`, async () => {
      const app = await openAt(scheme, desktop);
      if (!app) return;
      await openSettings(app);
      await app.waitFor("text:You are not signed in.");
      await capture(app, `settings-top-${scheme}-${width}`);
      await bottom(app);
      await app.waitFor("text:Telemetry");
      await capture(app, `settings-bottom-${scheme}-${width}`);

      await app.scroll("id:settings-scroll", -TO_BOTTOM);
      await app.press("id:settings-scroll >> role:button[Sign in]");
      await app.waitFor("id:sign_in-email");
      await app.type("id:sign_in-email", "ada@example.com");
      await app.type("id:sign_in-password", "hunter22");
      await app.press("id:sign_in-form >> role:button[Sign in]");
      await app.waitFor("id:sign_in-account", { timeout: 10_000 });
      await backToSettings(app);
      await app.waitFor("text:ada");
      await capture(app, `settings-signed-in-${scheme}-${width}`);

      await pick(app, 1, "中文");
      await app.waitFor("text:语言");
      await capture(app, `settings-zh-${scheme}-${width}`);
      await pick(app, 0, "English");
      await app.waitFor("text:Language");
    }, TEST_TIMEOUT);
  }
}