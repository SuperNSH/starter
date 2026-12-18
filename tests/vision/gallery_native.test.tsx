import { open, test } from "nsh/test";

async function capture(shot: () => Promise<unknown>): Promise<void> {
  try {
    await shot();
  } catch (error) {
    if (!String(error).includes("needs a real platform")) throw error;
  }
}

const OUT = "docs/evidence/ui/native";
const SUMMARY = "text:Every control of the app's own library, with its states. Hover, press, focus and disable each one.";
const TEST_TIMEOUT = 120_000;

for (const scheme of ["light", "dark"] as const) {
  test(`native controls, ${scheme}, desktop`, async () => {
    const app = await open("../..", { colorScheme: scheme });
    await app.setViewport(1280, 800);
    await app.press("label:UI gallery >> nth=0");
    await app.waitFor(SUMMARY);
    await capture(() => app.screenshot(`${OUT}/gallery-top-${scheme}-macos.png`));
    await app.scroll("id:gallery-scroll", 420);
    await app.waitFor("text:Native presses: 0");
    await capture(() => app.screenshot(`${OUT}/native-controls-${scheme}-macos.png`));
  }, TEST_TIMEOUT);
}
