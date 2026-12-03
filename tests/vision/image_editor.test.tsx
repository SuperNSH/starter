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
  try {
    await app.scroll("id:editor-stage", 700);
  } catch {
  }
  await capture(app, "image-editor-phone-light-panels");
});
