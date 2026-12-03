import { open, test } from "nsh/test";

const OUT = "docs/evidence/ui/native-vs-app";
const TEST_TIMEOUT = 180_000;

for (const scheme of ["light", "dark"] as const) {
  test(`native vs app, ${scheme}, desktop`, async () => {
    const app = await open("../..", { colorScheme: scheme });
    await app.setViewport(1280, 800);
    await app.press("label:Native vs app >> nth=0");
    await app.waitFor("text:last pressed: none");
    for (let at = 0; at < 9; at++) {
      await app.screenshot(`${OUT}/${scheme}-${at}.png`);
      await app.scroll("id:native-scroll", 620);
    }
  }, TEST_TIMEOUT);
}
