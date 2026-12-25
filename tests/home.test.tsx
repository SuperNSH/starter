import { expect, open, test, type App } from "nsh/test";
import { page as pageOf, homeRows, pageSummary, pageTitle, sidebar, sidebarSections } from "../src/app/pages";
import { t } from "nsh/i18n";
import { HOME } from "../src/app/routes";

function app(): Promise<App> {
  return open("..", { clock: { time: 0 } });
}

test("every_page_has_a_card_on_home", async () => {
  const opened = await app();
  await opened.waitFor("text:Everything the boilerplate demonstrates, one page each.");
  for (const route of sidebar()) {
    if (route === HOME) continue;
    const page = pageOf(route);
    const card = `id:page-${page.key}`;
    expect(opened.count(card)).toBe(1);
    expect(opened.shows(pageSummary(page))).toBe(true);
  }
  expect(opened.count("id:page-home")).toBe(0);
});

test("a_card_opens_its_page_and_back_returns", async () => {
  const opened = await app();
  await opened.waitFor("text:Everything the boilerplate demonstrates, one page each.");
  await opened.press("id:page-diagnostics");
  await opened.waitFor("text:/Capabilities|CAPABILITIES/");
  await opened.back();
  await opened.waitFor("text:Everything the boilerplate demonstrates, one page each.");
});

test("the_rows_under_the_cards_are_listed", async () => {
  const opened = await app();
  await opened.waitFor("text:Everything the boilerplate demonstrates, one page each.");
  for (const row of homeRows()) {
    expect(opened.shows(t(row.labelKey))).toBe(true);
    expect(opened.count(`id:${row.testId}`)).toBe(1);
  }
});

test("a_card_alone_in_its_row_is_as_wide_as_the_others", async () => {
  const opened = await app();
  await opened.waitFor("text:Everything the boilerplate demonstrates, one page each.");
  await opened.setViewport(1280, 900);
  const full = opened.layout("id:page-gallery");
  const alone = opened.layout("id:page-remote_screen");
  expect(full).not.toBeNull();
  expect(alone).not.toBeNull();
  expect(alone!.width).toBe(full!.width);
});

test("the_cards_sit_under_their_section_in_order", async () => {
  const opened = await app();
  await opened.waitFor("text:Everything the boilerplate demonstrates, one page each.");
  let floor = -1;
  for (const section of sidebarSections()) {
    if (section.titleKey === null) continue;
    const id = section.titleKey.slice(section.titleKey.lastIndexOf(".") + 1);
    const label = opened.layout(`id:home-section-${id}`);
    expect(label).not.toBeNull();
    expect(opened.shows(t(section.titleKey))).toBe(true);
    expect((label?.y ?? -1) > floor).toBe(true);
    for (const route of section.routes) {
      const card = opened.layout(`id:page-${pageOf(route).key}`);
      expect((card?.y ?? -1) > (label?.y ?? 0)).toBe(true);
      floor = Math.max(floor, card?.y ?? 0);
    }
  }
});

test("a_cards_icon_starts_level_with_its_titles_capitals", async () => {
  const opened = await app();
  await opened.waitFor("text:Everything the boilerplate demonstrates, one page each.");
  const found = pageOf(sidebarSections().find((section) => section.titleKey !== null)!.routes[0]);
  const icon = opened.layout(`id:page-${found.key}-icon`);
  const title = opened.layout(`text:${pageTitle(found)}`);
  expect(icon).not.toBeNull();
  expect(title).not.toBeNull();
  expect(icon!.y - title!.y).toBe(4);
});

test("the_rows_under_the_cards_sit_side_by_side", async () => {
  const opened = await app();
  await opened.waitFor("text:Everything the boilerplate demonstrates, one page each.");
  await opened.setViewport(1280, 900);
  const [first, second] = homeRows().map((row) => opened.layout(`id:${row.testId}`)!);
  expect(second.y).toBe(first.y);
  expect(second.x).toBeGreaterThan(first.x + first.width);
});
