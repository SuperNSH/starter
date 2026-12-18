import { open, test } from "nsh/test";

async function capture(shot: () => Promise<unknown>): Promise<void> {
  try {
    await shot();
  } catch (error) {
    if (!String(error).includes("needs a real platform")) throw error;
  }
}

const OUT = "docs/evidence/ui/vision";
const SCROLL_VIEW = "id:gallery-scroll";
const STEP = 700;
const STOPS = 14;
const TEST_TIMEOUT = 300_000;

type GalleryApp = Awaited<ReturnType<typeof open>>;

for (const scheme of ["light", "dark"] as const) {
  test(`gallery sweep, ${scheme}, phone`, async () => {
    const app = await open("../..", { colorScheme: scheme });
    await app.press("label:UI gallery");
    await app.waitFor("text:Every control of the app's own library, with its states. Hover, press, focus and disable each one.");
    await sweep(app, scheme, "phone");
  }, TEST_TIMEOUT);

  test(`gallery sweep, ${scheme}, desktop`, async () => {
    const app = await open("../..", { colorScheme: scheme });
    await app.press("label:UI gallery");
    await app.waitFor("text:Every control of the app's own library, with its states. Hover, press, focus and disable each one.");
    await app.setViewport(1280, 800);
    await app.waitFor("text:Every control of the app's own library, with its states. Hover, press, focus and disable each one.");
    await sweep(app, scheme, "desktop");
  }, TEST_TIMEOUT);
}

async function sweep(app: GalleryApp, scheme: string, width: string) {
  for (let stop = 0; stop < STOPS; stop += 1) {
    if (stop > 0) {
      await app.scroll(SCROLL_VIEW, STEP);
    }
    const name = `gallery-stop-${String(stop).padStart(2, "0")}-${scheme}-${width}.png`;
    await capture(() => app.screenshot(`${OUT}/${name}`));
  }
}
