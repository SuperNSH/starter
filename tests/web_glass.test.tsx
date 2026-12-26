import { expect, open, test, type App } from "nsh/test";
import * as design from "../src/ui/Design";
import { bendAt } from "../web/host.js";

const WIDTH = 160;
const HEIGHT = 40;
const RADIUS = 20;
const EDGE = 14;
const VIEW_IDS = 300;

function start(platform: "web" | "linux", colorScheme: "dark" | "light" = "dark"): Promise<App> {
  return open("./web_glass_app.tsx", { platform, colorScheme, width: 900, height: 200, clock: { time: 0 } });
}

function lens(id: string): string {
  return `id:${id} >> id:web-lens`;
}

function bend(x: number, y: number) {
  return bendAt(x, y, WIDTH, HEIGHT, [RADIUS, RADIUS, RADIUS, RADIUS], EDGE);
}

function shadowsOfEveryView(app: App) {
  return Array.from({ length: VIEW_IDS }, (_, id) => app.viewStyle(`view:${id + 1}`)?.boxShadow ?? []);
}

test("a glass button on the web bends what is behind it", async () => {
  const app = await start("web");
  await app.waitFor(lens("plain"));
  const { regular, clear } = design.lens;
  const radius = (app.layout("id:plain")?.height ?? 0) / 2;
  expect(app.nativeProps(lens("plain"))).toEqual({ name: "starter.lens", props: { radii: [radius, radius, radius, radius], ...regular } });
  expect(app.nativeProps(lens("clear"))?.props).toMatchObject({ ...clear });
});

test("a filled button and one on the page have the rim and no lens", async () => {
  const app = await start("web");
  await app.waitFor("id:prominent >> id:web-glass");
  await app.waitFor("id:in-page >> id:web-glass");
  expect(app.shows(lens("prominent"))).toBe(false);
  expect(app.shows(lens("in-page"))).toBe(false);
});

test("a button's glass is one even fill under a thin edge, and only a panel fades from its top", async () => {
  const app = await start("web");
  await app.waitFor("id:plain >> id:web-glass");
  await app.waitFor("id:panel >> id:web-glass");
  const deepest = (id: string) => {
    const shadows = app.viewStyle(`id:${id} >> id:web-glass-face`)?.boxShadow ?? [];
    expect(shadows.length).toBeGreaterThan(0);
    return Math.max(...shadows.map((shadow) => shadow.blur));
  };
  expect(deepest("plain")).toBe(0);
  expect(deepest("in-page")).toBe(0);
  expect(deepest("panel")).toBeGreaterThan(5);
});

test("a dropdown list on the web has the panel's blur and lit edges", async () => {
  const app = await start("web");
  await app.press("id:region");
  await app.waitFor("role:option[Europe]");
  await app.waitFor("id:panel >> id:web-glass");
  const panel = app.viewStyle("id:panel >> id:web-glass-face")!.boxShadow!;
  const lifted = shadowsOfEveryView(app).filter((shadows) => shadows.length === panel.length + 1);
  expect(lifted.map((shadows) => shadows.slice(0, panel.length))).toEqual([panel]);
});

test("the lens shows in light mode, and is gone in Solid and off the web", async () => {
  const app = await start("web");
  await app.waitFor(lens("plain"));
  await app.press("id:solid");
  await app.waitFor(lens("plain"), { state: "gone" });
  await (await start("web", "light")).waitFor(lens("plain"));
  expect((await start("linux")).shows("id:web-glass")).toBe(false);
});

test("the lens leaves its middle alone and pulls each edge inward", () => {
  expect(Math.hypot(bend(WIDTH / 2, HEIGHT / 2).x, bend(WIDTH / 2, HEIGHT / 2).y)).toBe(0);
  expect(bend(WIDTH / 2, 1).y).toBeGreaterThan(0.5);
  expect(bend(WIDTH / 2, HEIGHT - 1).y).toBeLessThan(-0.5);
  expect(bend(1, HEIGHT / 2).x).toBeGreaterThan(0.5);
  expect(bend(WIDTH - 1, HEIGHT / 2).x).toBeLessThan(-0.5);
  const corner = bend(8, 8);
  expect(corner.x).toBeGreaterThan(0);
  expect(Math.abs(corner.x - corner.y)).toBeLessThan(0.001);
  expect(bend(WIDTH / 2, 2).y).toBeGreaterThan(bend(WIDTH / 2, 8).y);
});
