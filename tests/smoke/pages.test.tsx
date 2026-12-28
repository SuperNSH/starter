import { expect, open, test } from "nsh/test";
import type { App } from "nsh/test";

const PAGES: Array<{ id: string; marker: string; dismiss?: string }> = [
  { id: "page-gallery", marker: "text:Buttons and controls" },
  { id: "page-native_vs_app", marker: "id:native-scroll" },
  { id: "page-forms", marker: "id:signup-email" },
  { id: "page-data", marker: "text:Shipping a Rust shell" },
  { id: "page-data_item", marker: "text:Add a comment" },
  { id: "page-data_devtools", marker: "text:Query cache" },
  { id: "page-lists", marker: "text:Recent orders" },
  { id: "page-canvas", marker: "text:Sketch" },
  { id: "page-infinite_canvas", marker: "id:ic-board" },
  { id: "page-multiuser", marker: "id:mu-board" },
  { id: "page-shaders", marker: "text:Shader lab" },
  { id: "page-image_editor", marker: "id:editor-stage" },
  { id: "page-motion", marker: "text:Reduced motion" },
  { id: "page-overlays", marker: "text:Dialogs, popups, menus, toasts and desktop surfaces, each in a flow." },
  { id: "page-platform", marker: "text:Pick an image" },
  { id: "page-platform_device", marker: "text:Screen reader" },
  { id: "page-remote_screen", marker: "text:Delivery status" },
  { id: "page-analytics", marker: "text:Refund rate" },
  { id: "page-music", marker: "id:music-bar" },
  { id: "page-audio", marker: "id:audio-waveform" },
  { id: "page-ai_chat", marker: "id:ai_chat-draft" },
  { id: "page-tutorial", marker: "text:Take the tour", dismiss: "role:button[Skip the tour]" },
  { id: "page-errors", marker: "text:Error log" },
  { id: "page-query_lab", marker: "text:Stale time and refetch" },
  { id: "page-system", marker: "id:system-clock-digital" },
  { id: "page-floating", marker: "id:floating-canvas" },
  { id: "page-items", marker: "id:items-row-1" },
  { id: "page-items_detail", marker: "id:items_detail-body" },
  { id: "page-sign_in", marker: "id:sign_in-email" },
  { id: "page-settings", marker: "text:Language" },
  { id: "page-diagnostics", marker: "text:Start sample task" },
];

const SKIPPED_ON_WEB = [
  "file and folder dialogs (desktop-only file requests)",
  "speech recognition (no recognizer on the web)",
  "the system tab bar (nsh/mobile renders nothing off iOS and Android)",
];

async function openShell(): Promise<{ app: App; phone: boolean }> {
  try {
    return { app: await open("../..", { clock: {}, width: 1280, height: 800 }), phone: false };
  } catch (error) {
    if ((error as { code?: string }).code !== "ERR_NSH_TEST_UNSUPPORTED") throw error;
    return { app: await open("../..", { clock: {} }), phone: true };
  }
}

async function homeRowInView(app: App, phone: boolean, id: string): Promise<void> {
  if (!phone) return;
  for (let step = 0; step < 6; step++) {
    const row = app.layout(`id:${id}`);
    const home = app.layout("id:home-scroll");
    if (!home) return;
    const top = home.y + 140;
    const bottom = home.y + home.height - 200;
    const middle = row ? row.y + row.height / 2 : bottom + 1200;
    if (middle >= top && middle <= bottom) return;
    try {
      await app.scroll("id:home-scroll", middle - (top + bottom) / 2);
    } catch (error) {
      throw new Error(`home cannot scroll to ${id}; on a phone, check that the screen stayed on. ${String(error)}`);
    }
  }
}

async function goBack(app: App, leaving: string): Promise<void> {
  await app.back();
  await app.waitFor(leaving, { state: "gone" });
}

async function goHome(app: App, leaving: string): Promise<void> {
  await goBack(app, leaving);
  if (app.count("id:nav-home") > 0 && app.count("id:page-gallery") === 0) {
    await app.press("id:nav-home >> nth=0");
  }
}

async function visit(where: string, steps: (at: (step: string) => void) => Promise<void>): Promise<void> {
  let step = "open";
  try {
    await steps((next) => (step = next));
  } catch (error) {
    throw new Error(`${where}, ${step}: ${String(error)}`);
  }
}

test("every page opens from the shell", async () => {
  expect(SKIPPED_ON_WEB).toEqual([
    "file and folder dialogs (desktop-only file requests)",
    "speech recognition (no recognizer on the web)",
    "the system tab bar (nsh/mobile renders nothing off iOS and Android)",
  ]);

  const { app, phone } = await openShell();
  await app.waitFor("text:Home");

  for (const page of PAGES) {
    await visit(page.id, async (at) => {
      await homeRowInView(app, phone, page.id);
      await app.press(`id:${page.id}`);
      await app.waitFor(page.marker);
      await app.wait(500);
      at("screenshot");
      try {
        await app.screenshot(`docs/evidence/shell/smoke/${page.id}.png`);
      } catch (error) {
        if (!String(error).includes("needs a real platform")) throw error;
      }
      if (page.dismiss) {
        at("dismiss");
        await app.press(page.dismiss);
        await app.waitFor(page.dismiss, { state: "gone" });
      }
      at("back");
      await goHome(app, page.marker);
    });
  }

  await visit("the theme editor", async (at) => {
    await app.press("id:page-settings");
    await app.waitFor("id:settings-themes-open");
    at("themes");
    await app.press("id:settings-themes-open");
    await app.waitFor("id:settings_themes-light");
    await app.press("id:settings_themes-new-light");
    await app.waitFor("id:settings_theme-name");
    try {
      await app.screenshot("docs/evidence/shell/smoke/settings_theme.png");
    } catch (error) {
      if (!String(error).includes("needs a real platform")) throw error;
    }
    at("back to the themes");
    await goBack(app, "id:settings_theme-name");
    await app.waitFor("id:settings_themes-light");
    at("back to the appearance page");
    await goBack(app, "id:settings_themes-light");
    await app.waitFor("id:settings-themes-open");
    at("back home");
    await goHome(app, "id:settings-themes-open");
  });

  await app.waitFor("text:Home");
}, 900_000);
