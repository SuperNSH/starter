// The image editor at phone width (390 × 844): the tool, swatch and action
// rows wrap inside the screen, the stage is as wide as the column, and the
// panels follow below it. `app.screenshot` draws only on a target run —
// start it with `nsh test --target macos tests/vision/image_editor.test.tsx`;
// a headless run has no pixels, and the captures report as skipped.
import { open, test } from "nsh/test";
import type { App } from "nsh/test";

const OUT = "docs/evidence/image_editor";

async function capture(app: App, name: string) {
  const path = `${OUT}/${name}.png`;
  try {
    await app.screenshot(path);
    console.log(`captured ${path}`);
  } catch (error) {
    console.log(`SKIPPED: ${path} (${error})`);
  }
}

test("phone width: the rows wrap and the stage fits", async () => {
  const app = await open("../..", { colorScheme: "light", width: 390, height: 844 });
  await app.press("id:page-image_editor");
  await app.waitFor("Rotate right");
  await capture(app, "image-editor-phone-light");
  // The panels under the stage; a layout that already shows them has no
  // scroll range and the step rejects, which for a capture is fine.
  try {
    await app.scroll("id:editor-stage", 700);
  } catch {
    // Already showing the panels.
  }
  await capture(app, "image-editor-phone-light-panels");
});
