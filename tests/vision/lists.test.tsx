import { open, test } from "nsh/test";

const VIEWS: [string, string, string][] = [
  ["orders", "Orders", "Recent orders"],
  ["quotes", "Quotes", "3000 rows, in table order. Titles sort."],
  ["tree", "Tree", "Selected src/lib.rs"],
  ["calendar", "Calendar", "November 2026"],
  ["grid", "Grid", "Jump to card 1500"],
  ["chat", "Chat", "msg 280"],
  ["carousel", "Carousel", "Slide 1 of 5"],
  ["pager", "Pages", "Page 1 of 50"],
];

async function snap(shot: () => Promise<Uint8Array>) {
  try {
    await shot();
  } catch (error) {
    if (!String(error).includes("needs a real platform")) throw error;
  }
}

async function capture(width: number, height: number, tag: string) {
  const app = await open("../..", { width, height, colorScheme: "light", clock: {} });
  await app.press("id:page-lists >> nth=0");
  for (const scheme of ["light", "dark"] as const) {
    if (scheme === "dark") {
      await app.setColorScheme("dark");
    }
    for (const [key, label, probe] of VIEWS) {
      await app.press(`id:lists-tab-${key}`);
      await app.waitFor(`text:${label}`);
      await app.waitFor(`text:${probe}`);
      await snap(() => app.screenshot(`docs/evidence/lists/${tag}-${scheme}-${label.toLowerCase()}.png`));
    }
    await app.setColorScheme("light");
  }
  app.dispose();
}

test("the lists page at phone width, light and dark", async () => {
  await capture(390, 844, "phone");
}, 120_000);

test("the lists page at desktop width, light and dark", async () => {
  await capture(1280, 800, "desktop");
}, 120_000);
