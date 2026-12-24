import { open, test, type App } from "nsh/test";

const OUT = "docs/evidence/ui/brand-audit/mobile";
const TIMEOUT = 240_000;

async function shot(app: App, name: string): Promise<void> {
  await app.wait(450);
  try {
    await app.screenshot(`${OUT}/${name}.png`);
  } catch (error) {
    if (!String(error).includes("needs a real platform")) throw error;
  }
}

async function openMobile(colorScheme: "dark" | "light", style: "glass" | "classic" | "transparent" | "solid" = "glass"): Promise<App> {
  return open("../..", {
    colorScheme,
    storage: {
      "app.config": JSON.stringify({
        schema_version: 2,
        interface_style: style,
        pane_style: "comfortable",
        color_scheme: colorScheme,
        theme: colorScheme,
      }),
    },
  });
}

async function tapHomeRow(app: App, id: string, scrollBy: number): Promise<void> {
  if (scrollBy > 0) {
    try {
      await app.scroll("id:home-scroll", scrollBy);
    } catch {
    }
  }
  await app.waitFor(`id:${id}`);
  await app.press(`id:${id}`);
}

for (const scheme of ["dark", "light"] as const) {
  test(`mobile ${scheme} gallery and settings`, async () => {
    const app = await openMobile(scheme, "glass");
    await app.waitFor("id:home-scroll");

    await tapHomeRow(app, "page-gallery", 0);
    await app.waitFor("id:gallery-group-1");
    await shot(app, `mobile-${scheme}-gallery-hub`);

    await app.press("id:gallery-group-1");
    await app.waitFor("id:gallery-search");
    await shot(app, `mobile-${scheme}-gallery-g1-controls`);
    await app.back();
    await app.waitFor("id:gallery-group-8");

    await app.scroll("id:gallery-scroll", 400);
    await app.press("id:gallery-group-8");
    await app.waitFor("id:gallery-search");
    await shot(app, `mobile-${scheme}-gallery-g8-theme`);
    await app.back();
    await app.waitFor("id:gallery-group-1");
    await app.back();
    await app.waitFor("id:home-scroll");

    await tapHomeRow(app, "page-settings", 1600);
    await app.waitFor("id:settings-scroll");
    await app.scroll("id:settings-scroll", 500);
    await app.waitFor("id:settings-appearance");
    await shot(app, `mobile-${scheme}-settings-appearance`);

    await app.scroll("id:settings-scroll", 500);
    await app.press("id:settings-themes-open");
    await app.waitFor("id:settings_themes-dark");
    await shot(app, `mobile-${scheme}-settings-themes`);
    await app.dispose();
  }, TIMEOUT);
}

test("mobile interface styles", async () => {
  for (const style of ["classic", "transparent", "solid"] as const) {
    const app = await openMobile("dark", style);
    await app.waitFor("id:home-scroll");
    await app.wait(2500);
    await app.scroll("id:home-scroll", 300);
    await shot(app, `mobile-style-${style}-home`);
    await app.dispose();
  }
}, TIMEOUT);
