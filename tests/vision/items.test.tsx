import { open, test } from "nsh/test";
import type { App } from "nsh/test";

const OUT = "docs/evidence/project/vision";
const TEST_TIMEOUT = 180_000;

async function capture(app: App, name: string): Promise<void> {
  try {
    await app.screenshot(`${OUT}/${name}.png`);
  } catch (error) {
    if (!String(error).includes("needs a real platform")) throw error;
  }
}

async function failEverything(app: App): Promise<void> {
  const all = "id:devtools-failures >> text:All";
  if (app.count(all) > 0) await app.press(all);
  else await app.nativeEvent("id:devtools-failures", "change", { index: 2 });
}

async function openAt(scheme: "light" | "dark", desktop: boolean): Promise<App | null> {
  if (!desktop) return open("../..", { clock: {}, colorScheme: scheme });
  try {
    return await open("../..", { clock: {}, colorScheme: scheme, width: 1280, height: 800 });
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

let homeOffset = 0;

async function openFromHome(app: App, id: string): Promise<void> {
  const to = Math.max(0, HOME_INDEX[id] * 90 - 250);
  try {
    if (to !== homeOffset) await app.scroll("id:home-scroll", to - homeOffset);
    homeOffset = to;
  } catch {
  }
  await app.press(`id:${id}`);
}

const HOME_TEXT = "text:Everything the boilerplate demonstrates, one page each.";

async function home(app: App): Promise<void> {
  if (app.count("id:nav-home") > 0) {
    await app.press("id:nav-home >> nth=0");
  } else {
    for (let depth = 0; depth < 3 && app.count(HOME_TEXT) === 0; depth++) await app.back();
  }
  await app.waitFor(HOME_TEXT);
}

for (const desktop of [false, true]) {
  const width = desktop ? "desktop" : "phone";
  for (const scheme of ["light", "dark"] as const) {
    test(`items, ${scheme}, ${width}`, async () => {
      const app = await openAt(scheme, desktop);
      if (!app) return;
      homeOffset = 0;
      await app.waitFor("text:Everything the boilerplate demonstrates, one page each.");

      await openFromHome(app, "page-items");
      await app.waitFor("id:items-loading");
      await capture(app, `items-loading-${scheme}-${width}`);
      await app.clock!.runFor(1000);
      await app.waitFor("id:items-row-3");
      await app.wait(400);
      await capture(app, `items-list-${scheme}-${width}`);

      await app.press("id:items-row-3");
      await app.clock!.runFor(1000);
      await app.waitFor("text:By Alan Kay");
      await app.wait(400);
      await capture(app, `items-detail-${scheme}-${width}`);

      await home(app);
      await openFromHome(app, "page-data_devtools");
      await app.waitFor("text:Fake API");
      await failEverything(app);
      await home(app);
      await openFromHome(app, "page-items");
      await app.clock!.runFor(3000);
      await app.waitFor("text:Couldn't load the items", { timeout: 10_000 });
      await app.wait(400);
      await capture(app, `items-error-${scheme}-${width}`);
    }, TEST_TIMEOUT);
  }
}
