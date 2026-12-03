import { open, test } from "nsh/test";
import type { App } from "nsh/test";

const DIR = "docs/evidence/foundation";

async function shot(app: App, name: string) {
  await app.screenshot(`${DIR}/${name}.png`);
}

async function diagnosticsPage(scheme: "light" | "dark") {
  return open("../..", {
    clock: {},
    storage: { "app.first_run_done": "1" },
    colorScheme: scheme,
  });
}

async function capture(name: string, scheme: "light" | "dark") {
  const app = await diagnosticsPage(scheme);
  await app.press("text:Diagnostics");
  await app.waitFor("text:Capabilities");
  await shot(app, `diagnostics-${name}`);

  await app.press("role:button[Send test error]");
  await app.waitFor("text:Test error from Diagnostics. Dismiss it when read.");
  await shot(app, `error-surface-${name}`);

  await app.press("role:button[Dismiss]");
  await app.waitFor("text:/Test error from Diagnostics/", { state: "gone" });
}

test("diagnostics and the error surface in light", async () => {
  await capture("light", "light");
});

test("diagnostics and the error surface in dark", async () => {
  await capture("dark", "dark");
});
