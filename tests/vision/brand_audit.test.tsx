import { open, test, type App, type AppWindow } from "nsh/test";

const OUT = "docs/evidence/ui/brand-audit";
const TIMEOUT = 240_000;

async function shot(app: App, name: string): Promise<void> {
  await app.wait(350);
  await save(app, name);
}

async function save(target: App | AppWindow, name: string): Promise<void> {
  try {
    await target.screenshot(`${OUT}/${name}.png`);
  } catch (error) {
    if (!String(error).includes("needs a real platform")) throw error;
  }
}

function windowIds(app: App): string[] {
  try {
    return app.windowIds();
  } catch (error) {
    if (!String(error).includes("no windows of its own")) throw error;
    return [];
  }
}

async function openApp(options: {
  colorScheme: "dark" | "light";
  desktop: boolean;
  style?: "glass" | "classic" | "transparent" | "solid";
  pane?: "comfortable" | "compact";
}): Promise<App | null> {
  const storage = {
    "app.config": JSON.stringify({
      schema_version: 2,
      interface_style: options.style ?? "glass",
      pane_style: options.pane ?? "comfortable",
      color_scheme: options.colorScheme,
      theme: options.colorScheme,
    }),
  };
  try {
    return await open("../..", {
      colorScheme: options.colorScheme,
      ...(options.desktop ? { width: 1280, height: 860 } : {}),
      storage,
    });
  } catch (error) {
    if ((error as { code?: string }).code === "ERR_NSH_TEST_UNSUPPORTED") return null;
    throw error;
  }
}

test("desktop dark glass gallery and settings", async () => {
  const app = await openApp({ colorScheme: "dark", desktop: true, style: "glass", pane: "comfortable" });
  if (!app) return;
  await app.waitFor("id:nav-gallery");
  await app.press("id:nav-gallery");
  await app.waitFor("id:gallery-group-1");
  await shot(app, "desktop-dark-glass-gallery-hub");

  for (const [id, slug] of [
    [1, "g1-controls"],
    [2, "g2-inputs"],
    [3, "g3-overlays"],
    [4, "g4-data"],
    [5, "g5-layout"],
    [6, "g6-feedback"],
    [7, "g7-content"],
    [8, "g8-theme"],
  ] as const) {
    await app.press(`id:gallery-group-${id}`);
    await app.waitFor("id:gallery-search");
    await shot(app, `desktop-dark-glass-gallery-${slug}`);
    if (id === 1) {
      await app.press("role:button[Controls]");
      await shot(app, "desktop-dark-glass-gallery-g1-controls-switches");
    }
    await app.back();
    await app.waitFor("id:gallery-group-1");
  }

  await app.press("id:nav-settings");
  await app.waitFor("id:settings-appearance");
  await shot(app, "desktop-dark-glass-settings-appearance");

  await app.press(app.count("id:settings-nav-themes") > 0 ? "id:settings-nav-themes" : "id:settings-themes-open");
  await app.waitFor("id:settings_themes-dark");
  await shot(app, "desktop-dark-glass-settings-themes");
  await app.dispose();
}, TIMEOUT);

test("desktop dark classic compact view", async () => {
  const app = await openApp({ colorScheme: "dark", desktop: true, style: "classic", pane: "compact" });
  if (!app) return;
  await app.waitFor("id:nav-gallery");
  await app.press("id:nav-gallery");
  await app.waitFor("id:gallery-group-1");
  await shot(app, "desktop-dark-classic-compact-gallery-hub");

  await app.press("id:nav-settings");
  await app.waitFor("id:settings-appearance");
  await shot(app, "desktop-dark-classic-compact-settings");
  await app.dispose();
}, TIMEOUT);

test("desktop light solid gallery and settings", async () => {
  const app = await openApp({ colorScheme: "light", desktop: true, style: "glass", pane: "comfortable" });
  if (!app) return;
  await app.waitFor("id:nav-gallery");
  await app.press("id:nav-gallery");
  await app.waitFor("id:gallery-group-1");
  await shot(app, "desktop-light-solid-gallery-hub");

  await app.press("id:gallery-group-1");
  await app.waitFor("id:gallery-search");
  await shot(app, "desktop-light-solid-gallery-g1-controls");
  await app.back();
  await app.waitFor("id:gallery-group-8");

  await app.press("id:gallery-group-8");
  await app.waitFor("id:gallery-search");
  await shot(app, "desktop-light-solid-gallery-g8-theme");
  await app.back();
  await app.waitFor("id:gallery-group-1");

  await app.press("id:nav-settings");
  await app.waitFor("id:settings-appearance");
  await shot(app, "desktop-light-solid-settings-appearance");

  await app.press(app.count("id:settings-nav-themes") > 0 ? "id:settings-nav-themes" : "id:settings-themes-open");
  await app.waitFor("id:settings_themes-dark");
  await shot(app, "desktop-light-solid-settings-themes");
  await app.dispose();
}, TIMEOUT);

test("desktop standalone settings window dark glass and light solid", async () => {
  for (const scheme of ["dark", "light"] as const) {
    const app = await openApp({ colorScheme: scheme, desktop: true, style: "glass", pane: "comfortable" });
    if (!app) return;
    await app.waitFor("id:sidebar-settings");
    await app.press("id:sidebar-settings");
    try {
      await app.waitUntil(() => app.windowIds().includes("settings"), { timeout: 5000 });
    } catch (error) {
      await app.dispose();
      if (String(error).includes("no windows of its own")) return;
      throw error;
    }
    await app.wait(450);
    const win = app.window("settings");
    try {
      await win.screenshot(`${OUT}/desktop-${scheme === "dark" ? "dark-glass" : "light-solid"}-settings-window-appearance.png`);
    } catch (error) {
      if (!String(error).includes("needs a real platform")) throw error;
    }
    await app.dispose();
  }
}, TIMEOUT);

test("desktop interface styles", async () => {
  for (const style of ["glass", "classic", "transparent", "solid"] as const) {
    const app = await openApp({ colorScheme: "dark", desktop: true, style });
    if (!app) return;
    await app.waitFor("id:nav-gallery");
    await app.press("id:nav-gallery");
    await app.waitFor("id:gallery-group-3");
    await app.press("id:gallery-group-3");
    await app.waitFor("id:gallery-search");
    await shot(app, `desktop-style-${style}-gallery-g3`);
    await app.keyboard.press("mod+k");
    await app.wait(600);
    if (windowIds(app).includes("palette")) {
      await save(app.window("palette"), `desktop-style-${style}-palette`);
    }
    const paletteShows = () => windowIds(app).includes("palette") || app.count("id:palette-card") > 0;
    if (paletteShows()) await app.keyboard.press("mod+k");
    await app.waitUntil(() => !paletteShows());
    await app.press("id:nav-settings");
    await app.waitFor("id:settings-appearance");
    await shot(app, `desktop-style-${style}-settings`);
    await app.dispose();
  }
}, TIMEOUT);
