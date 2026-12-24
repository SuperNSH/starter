import { open, test, type App } from "nsh/test";

const OUT = "docs/evidence/ui/brand-audit/web";
const TIMEOUT = 240_000;

async function shot(app: App, name: string): Promise<void> {
  await app.wait(350);
  try {
    await app.screenshot(`${OUT}/${name}.png`);
  } catch (error) {
    if (!String(error).includes("needs a real platform")) throw error;
  }
}

async function openWeb(options: {
  colorScheme: "dark" | "light";
  style?: "glass" | "classic";
  pane?: "comfortable" | "compact";
}): Promise<App> {
  const storage = {
    "app.config": JSON.stringify({
      schema_version: 2,
      interface_style: options.style ?? "glass",
      pane_style: options.pane ?? "comfortable",
      color_scheme: options.colorScheme,
      theme: options.colorScheme,
    }),
  };
  return open("../..", {
    colorScheme: options.colorScheme,
    width: 1280,
    height: 860,
    storage,
  });
}

test("web dark glass gallery and settings", async () => {
  const app = await openWeb({ colorScheme: "dark", style: "glass", pane: "comfortable" });
  await app.waitFor("id:nav-gallery");
  await app.press("id:nav-gallery");
  await app.waitFor("id:gallery-group-1");
  await shot(app, "web-dark-glass-gallery-hub");

  await app.press("id:gallery-group-1");
  await app.waitFor("id:gallery-search");
  await shot(app, "web-dark-glass-gallery-g1-controls");
  await app.press("role:button[Controls]");
  await shot(app, "web-dark-glass-gallery-g1-controls-switches");
  await app.back();
  await app.waitFor("id:gallery-group-8");

  await app.press("id:gallery-group-8");
  await app.waitFor("id:gallery-search");
  await shot(app, "web-dark-glass-gallery-g8-theme");
  await app.back();
  await app.waitFor("id:gallery-group-1");

  await app.press("id:nav-settings");
  await app.waitFor("id:settings-appearance");
  await shot(app, "web-dark-glass-settings-appearance");

  await app.press(app.count("id:settings-nav-themes") > 0 ? "id:settings-nav-themes" : "id:settings-themes-open");
  await app.waitFor("id:settings_themes-dark");
  await shot(app, "web-dark-glass-settings-themes");
  await app.dispose();
}, TIMEOUT);

test("web light solid gallery and settings", async () => {
  const app = await openWeb({ colorScheme: "light", style: "glass", pane: "comfortable" });
  await app.waitFor("id:nav-gallery");
  await app.press("id:nav-gallery");
  await app.waitFor("id:gallery-group-1");
  await shot(app, "web-light-solid-gallery-hub");

  await app.press("id:gallery-group-1");
  await app.waitFor("id:gallery-search");
  await shot(app, "web-light-solid-gallery-g1-controls");
  await app.back();
  await app.waitFor("id:gallery-group-8");

  await app.press("id:gallery-group-8");
  await app.waitFor("id:gallery-search");
  await shot(app, "web-light-solid-gallery-g8-theme");
  await app.back();
  await app.waitFor("id:gallery-group-1");

  await app.press("id:nav-settings");
  await app.waitFor("id:settings-appearance");
  await shot(app, "web-light-solid-settings-appearance");

  await app.press(app.count("id:settings-nav-themes") > 0 ? "id:settings-nav-themes" : "id:settings-themes-open");
  await app.waitFor("id:settings_themes-dark");
  await shot(app, "web-light-solid-settings-themes");
  await app.dispose();
}, TIMEOUT);
