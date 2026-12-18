import { open, test } from "nsh/test";
import type { App } from "nsh/test";

const OUT = "docs/evidence/tsx/landing";
const TEST_TIMEOUT = 120_000;
const HOME_TEXT = "text:Everything the boilerplate demonstrates, one page each.";

async function capture(app: App, name: string): Promise<void> {
  try {
    await app.screenshot(`${OUT}/${name}.png`);
  } catch (error) {
    if (!String(error).includes("needs a real platform")) throw error;
  }
}

async function openAt(scheme: "light" | "dark", desktop: boolean): Promise<App | null> {
  if (!desktop) return open("../..", { clock: {}, colorScheme: scheme });
  try {
    return await open("../..", { clock: {}, colorScheme: scheme, width: 1280, height: 800 });
  } catch (error) {
    if ((error as { code?: string }).code !== "ERR_NSH_TEST_UNSUPPORTED") throw error;
    return null;
  }
}

for (const desktop of [true, false]) {
  const size = desktop ? "desktop" : "phone";
  for (const scheme of ["light", "dark"] as const) {
    test(`home, ${scheme}, ${size}`, async () => {
      const app = await openAt(scheme, desktop);
      if (!app) return;
      await app.waitFor(HOME_TEXT);
      await app.wait(400);
      await capture(app, `home-${scheme}-${size}`);
      if (desktop) {
        await app.press("id:nav-settings");
        await app.waitFor("id:settings-appearance");
        await app.wait(400);
        await capture(app, `settings-${scheme}-desktop`);
      }
    }, TEST_TIMEOUT);
  }
}
