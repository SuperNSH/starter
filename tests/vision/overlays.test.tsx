import { expect, open, test } from "nsh/test";
import type { App } from "nsh/test";

const OUT = "docs/evidence/overlays";

async function capture(app: App, path: string): Promise<void> {
  try {
    await app.screenshot(path);
  } catch (error) {
    if (!String(error).includes("needs a real platform")) throw error;
  }
}

async function page(scheme: "light" | "dark", desktop: boolean) {
  const app = await open("../..", {
    colorScheme: scheme,
    ...(desktop ? { platform: "macos", width: 900, height: 700 } : { platform: "ios", width: 390, height: 844 }),
  });
  await app.press(desktop ? "id:nav-overlays" : "label:Overlays");
  await app.waitFor("text:Rename file…");
  return app;
}

for (const scheme of ["light", "dark"] as const) {
  test(`dialog and alerts open, in ${scheme} at desktop width`, async () => {
    const app = await page(scheme, true);

    await app.press("role:button[Rename file…]");
    await app.waitFor("text:Rename file");
    await capture(app, `${OUT}/dialog-open-${scheme}.png`);
    await app.press("role:button[Cancel]");

    await app.onDialog((dialog) => dialog.buttons.includes("Delete draft") ? "Delete draft" : null);
    await app.press("role:button[Delete draft…]");
    await app.waitFor("text:Deleted the draft");
    expect(app.dialogs().length).toBe(1);
    expect(app.dialogs()[0].title).toContain("Release notes");
    await capture(app, `${OUT}/alert-flow-${scheme}.png`);
  });

  test(`sheet, popover and menus open, in ${scheme} at desktop width`, async () => {
    const app = await page(scheme, true);

    await app.press("role:button[Notification settings…]");
    await app.waitFor("text:Opened");
    await capture(app, `${OUT}/sheet-desktop-${scheme}.png`);
    await app.press("role:button[Done]");

    await app.press("id:share-trigger");
    await app.waitFor("text:Share “Q3 roadmap”");
    await capture(app, `${OUT}/popover-open-${scheme}.png`);
    await app.press("id:share-trigger");

    await app.press("id:actions-trigger");
    await app.waitFor("role:menuitem[Rename]");
    await capture(app, `${OUT}/menu-open-${scheme}.png`);
    await app.press("role:menuitem[Rename]");

    await app.rightClick("id:file-card");
    await app.waitFor("role:menuitem[Copy]");
    await capture(app, `${OUT}/context-menu-open-${scheme}.png`);
    await app.press("role:menuitem[Copy]");
  });

  test(`hover card, tooltip and toasts open, in ${scheme} at desktop width`, async () => {
    const app = await page(scheme, true);

    await app.hover("id:hover-card-trigger");
    await app.waitFor("role:button[Follow]");
    await capture(app, `${OUT}/hover-card-open-${scheme}.png`);
    await app.hover("id:file-card");

    await app.hover("id:save-chip");
    await app.waitFor("text:Saves the draft (⌘S)");
    await capture(app, `${OUT}/tooltip-open-${scheme}.png`);
    await app.hover("id:file-card");

    await app.press("role:button[Save the draft]");
    await app.press("role:button[Sync now]");
    await app.waitFor("text:Sync failed");
    await capture(app, `${OUT}/toasts-open-${scheme}.png`);
  });

  test(`dock, resizable panels and code surfaces, in ${scheme} at desktop width`, async () => {
    const app = await page(scheme, true);

    await app.waitFor("id:tab-main");
    await capture(app, `${OUT}/dock-${scheme}.png`);

    await app.press("role:button[Wider]");
    await app.waitFor("text:First panel at 240 pt");
    await app.press("role:button[Narrower]");
    await app.waitFor("text:First panel at 200 pt");
    await capture(app, `${OUT}/panels-${scheme}.png`);

    await app.waitFor("text:Edits: 0");
    await capture(app, `${OUT}/editor-${scheme}.png`);
    await app.waitFor("text:+4 −1 in 2 changes");
    await capture(app, `${OUT}/diff-${scheme}.png`);
    await capture(app, `${OUT}/text-view-${scheme}.png`);
  });

  test(`sheet and popovers at phone width, in ${scheme}`, async () => {
    const app = await page(scheme, false);

    await app.wait(1000);
    const tall = app.layout("id:overlays-sheet-height")!;
    await app.scroll("id:overlays-scroll", Math.round(tall.y - 844 / 2));
    await app.nativeEvent("id:overlays-sheet-height", "change", { index: 2 });
    await app.press("role:button[Notification settings…]");
    await app.waitFor("text:Opened");
    await app.waitFor("id:sheet-tall-marker");
    await capture(app, `${OUT}/sheet-bottom-tall-${scheme}.png`);
    await app.press("role:button[Done]");
    await app.waitFor("text:Detent step 2 of 0–2");

    await app.press("id:actions-trigger");
    await app.waitFor("role:menuitem[Rename]");
    await capture(app, `${OUT}/menu-sheet-${scheme}.png`);
  });
}
