import { expect, open, test } from "nsh/test";
import { t } from "nsh/i18n";
import { HOME, SCHEME, fromUrl, id, parent, parse } from "../src/app/routes";
import type { Route } from "../src/app/routes";
import * as design from "../src/ui/Design";
import { homeRows, page, pageTitle, sidebar, tabs, title } from "../src/app/pages";
import { STARTUP } from "../src/app/startup";
import * as config from "../src/store/config";
import * as storeTelemetry from "../src/store/telemetry";

const SHOWCASE: readonly Route[] = [
  "gallery",
  "native_vs_app",
  "forms",
  "data",
  "data/item/3",
  "data/devtools",
  "lists",
  "canvas",
  "motion",
  "overlays",
  "platform",
  "platform/device",
  "remote_screen",
  "infinite_canvas",
  "multiuser",
  "shaders",
  "image_editor",
  "analytics",
  "music",
  "audio",
  "ai_chat",
  "tutorial",
  "errors",
  "query_lab",
  "system",
  "floating",
];

const segments = (route: Route): string[] => (route === HOME ? [] : route.split("/"));

const snake = (route: Route): string => (route === HOME ? "home" : route.replaceAll("/", "_"));

test("a link names its route", () => {
  expect(fromUrl(`${SCHEME}diagnostics`)).toBe("diagnostics");
  expect(fromUrl("other://diagnostics")).toBeNull();
  expect(parse([])).toBe(HOME);
  expect(parse(["nowhere"])).toBeNull();
  expect(fromUrl(`${SCHEME}nowhere`)).toBeNull();
});

test("an item link carries its id and sits on its list", () => {
  expect(fromUrl(`${SCHEME}items/4`)).toBe("items/4");
  expect(id("items/4")).toBe(4);
  expect(parent("items/4")).toBe("items");
  expect(parse(["items", "x"])).toBeNull();
  expect(parse(["items", "04"])).toBe("items/4");
  expect(id("items")).toBeNull();
  expect(parent("items")).toBeNull();
  expect(parse(["sign_in"])).toBe("sign_in");
});

test("every key is its route's name in snake case", () => {
  for (const route of sidebar()) {
    expect(page(route).key).toBe(snake(route));
  }
});

test("every listed screen opens from its link", () => {
  const unlisted: readonly Route[] = ["items/3", "sign_in"];
  const listed = [...sidebar(), ...unlisted, ...homeRows().map((row) => row.route)];
  for (const route of listed) {
    expect(parse(segments(route))).toBe(route);
  }
  expect(homeRows().map((row) => row.testId)).toEqual(["page-items_detail", "page-sign_in", "page-data_item", "page-deep-link"]);
  expect(tabs()).toEqual([HOME, "forms", "data", "motion", "items"]);
});

test("every path parses back into its route", () => {
  for (const route of SHOWCASE) {
    expect(parse(segments(route))).toBe(route);
  }
  expect("data/item/3").not.toBe("data/item/4");
  expect(id("data/item/3")).toBe(3);
  expect(parent("data/item/3")).toBe("data");
  expect(parse(["data", "item", "x"])).toBeNull();
});

test("a pushed screen has its own record", () => {
  expect(page("data/item/3").key).toBe("data_item");
  expect(page("data").key).toBe("data");
  expect(page("items/3").key).toBe("items_detail");
  expect(page("items").key).toBe("items");
  expect(title("items/4")).toBe(`${t("items_detail.page_title")} 4`);
  expect(title("settings")).toBe(pageTitle(page("settings")));
  expect(() => page("nowhere")).toThrow();
});

test("telemetry reads the config right after the config loads", () => {
  const at = STARTUP.indexOf(storeTelemetry.restore);
  expect(at).toBeGreaterThan(-1);
  expect(at).toBe(STARTUP.indexOf(config.loadConfig) + 1);
});

test("the appearance screens are pushed from Settings and have records", () => {
  expect(parse(["settings", "themes"])).toBe("settings/themes");
  expect(parse(["settings", "theme", "new-light"])).toBe("settings/theme/new-light");
  expect(parse(["settings", "theme", "copy-default"])).toBe("settings/theme/copy-default");
  expect(parse(["settings", "theme"])).toBeNull();
  expect(parse(["settings", "theme", "a/b"])).toBeNull();
  expect(parent("settings/themes")).toBe("settings");
  expect(parent("settings/theme/new-light")).toBe("settings/themes");
  expect(page("settings/themes").key).toBe("settings_themes");
  expect(page("settings/theme/new-light").key).toBe("settings_theme");
  expect(sidebar()).not.toContain("settings/themes");
  expect(tabs()).not.toContain("settings/themes");
});

test("the header, the tiles and the status bar share the pane's margins, and a wide pane has more columns", async () => {
  const app = await open("..", { platform: "macos", clock: {}, width: 1512, height: 944 });
  await app.press("id:page-gallery");
  await app.waitFor("id:gallery-group-1");
  const box = (selector: string) => app.layout(selector)!;
  const right = (selector: string) => box(selector).x + box(selector).width;
  const first = box("id:gallery-group-1");
  const last = box("id:gallery-group-4");
  expect(last.y).toBe(first.y);
  const iconInset = (button: string) => (box(button).width - design.icon.control.desktop) / 2;
  const near = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThanOrEqual(1);
  near(box("role:button[Back]").x + iconInset("role:button[Back]"), first.x);
  near(box("id:status-app").x, first.x);
  near(right("role:button[Account]") - iconInset("role:button[Account]"), last.x + last.width);
});

test("no page is centred: a list, a form and a grid start on the same left edge", async () => {
  const app = await open("..", { platform: "macos", clock: {}, width: 1512, height: 944 });
  const edge = async (page: string, first: string) => {
    await app.press(`id:nav-${page}`);
    await app.waitFor(first);
    return app.layout(first)!.x;
  };
  const tile = await edge("gallery", "id:gallery-group-1");
  const form = await edge("forms", "text:A full sign-up and a settings form on nsh-form.");
  const margin = app.layout("id:page-header")!.x + design.space.page.desktop;
  expect(Math.abs(form - margin)).toBeLessThanOrEqual(1);
  expect(Math.abs(tile - margin)).toBeLessThanOrEqual(1);
  expect(await edge("items", "id:items-split")).toBe(app.layout("id:page-header")!.x);
});
