import { open, test } from "nsh/test";
import type { App } from "nsh/test";

const OUT = "docs/evidence/project/vision";
const TEST_TIMEOUT = 180_000;

async function capture(app: App, name: string): Promise<void> {
  await app.wait(400);
  try {
    await app.screenshot(`${OUT}/${name}.png`);
  } catch (error) {
    if (!String(error).includes("needs a real platform")) throw error;
  }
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

async function openSignIn(app: App): Promise<void> {
  await app.waitFor("text:Everything the boilerplate demonstrates, one page each.");
  try {
    await app.scroll("id:home-scroll", 16 * 90 - 250);
  } catch {
  }
  await app.press("id:page-sign_in");
  await app.waitFor("id:sign_in-email");
}

for (const desktop of [false, true]) {
  const width = desktop ? "desktop" : "phone";
  for (const scheme of ["light", "dark"] as const) {
    test(`sign in, ${scheme}, ${width}`, async () => {
      const app = await openAt(scheme, desktop);
      if (!app) return;
      await openSignIn(app);
      await capture(app, `sign-in-empty-${scheme}-${width}`);

      await app.press("role:button[Sign in]");
      await app.waitFor("text:Enter a valid email address");
      await app.waitFor("text:Enter your password");
      await capture(app, `sign-in-errors-${scheme}-${width}`);

      await app.type("id:sign_in-email", "ada@example.com");
      await app.type("id:sign_in-password", "wrong-password");
      await app.press("role:button[Sign in]");
      await app.waitFor("text:Wrong email or password", { timeout: 10_000 });
      await capture(app, `sign-in-refused-${scheme}-${width}`);

      await app.clear("id:sign_in-password");
      await app.type("id:sign_in-password", "hunter22");
      await app.press("role:button[Sign in]");
      await app.waitFor("id:sign_in-account", { timeout: 10_000 });
      await capture(app, `sign-in-account-${scheme}-${width}`);

      await app.press("role:button[Sign out]");
      await app.waitFor("id:sign_in-email");
    }, TEST_TIMEOUT);
  }
}
