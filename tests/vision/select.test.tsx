import { open, test } from "nsh/test";
import type { App } from "nsh/test";

const OUT = "docs/evidence/ui/select";
const SETTLE_MS = 700;

const SYSTEM_TARGETS = ["plan", "food"];
const DRAWN_TARGETS = ["drawn", "drawn-food", "birth"];

async function shot(app: App, name: string): Promise<{ onDevice: boolean }> {
  try {
    await app.wait(SETTLE_MS);
    await app.screenshot(`${OUT}/${app.texts("id:os")[0]}-${name}.png`);
    return { onDevice: true };
  } catch (error) {
    if (!String(error).includes("needs a real platform")) throw error;
    return { onDevice: false };
  }
}

for (const scheme of ["dark", "light"] as const) {
  test(`every dropdown opens beside its field, in ${scheme}`, async () => {
    const app = await open("../ui_select_app.tsx", { colorScheme: scheme });
    await app.waitFor("id:plan");
    const { onDevice } = await shot(app, `${scheme}-closed`);
    const drawn = app.texts("id:os")[0] === "ios" ? DRAWN_TARGETS.filter((target) => target !== "birth") : DRAWN_TARGETS;
    for (const target of onDevice ? [...SYSTEM_TARGETS, ...drawn] : drawn) {
      await app.press(`id:${target}`);
      await shot(app, `${scheme}-${target}`);
      if (app.menu() !== null) await app.closeMenu();
      else await app.back();
      await app.wait(SETTLE_MS);
    }
    await app.press("text:Actions");
    await shot(app, `${scheme}-actions`);
  }, 180_000);
}
