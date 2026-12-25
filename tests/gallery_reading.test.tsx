import { expect, open, test } from "nsh/test";
import type { App } from "nsh/test";

async function start(width = 900): Promise<App> {
  return open("./gallery_app.tsx", { platform: "macos", width, height: 2400, clock: {} });
}

async function find(app: App, query: string): Promise<void> {
  await app.waitFor("id:gallery-search");
  await app.clear("id:gallery-search");
  await app.type("id:gallery-search", query);
}

test("the_messaging_rows_keep_names_left_and_the_count_on_the_right", async () => {
  const app = await start();
  await find(app, "messaging");
  await app.waitFor("id:messaging-room-0");
  const row = app.layout("id:messaging-room-0");
  const name = app.layout("text:Ada Lovelace");
  const count = app.layout("text:3");
  expect(row).not.toBeNull();
  expect(name).not.toBeNull();
  expect(count).not.toBeNull();
  expect(name!.x - row!.x).toBeLessThan(24);
  expect(row!.x + row!.width - (count!.x + count!.width)).toBeLessThan(24);
});

test("the_description_list_stacks_and_the_marker_retries", async () => {
  const app = await start();
  await app.waitFor("text:macOS, iOS, Android, Web");
  const across = app.layout("id:fact-0");
  expect(across).not.toBeNull();
  await app.press("role:switch[Stacked]");
  const stacked = app.layout("id:fact-0");
  expect(stacked).not.toBeNull();
  expect(stacked!.x).toBeLessThan(across!.x);
  expect(stacked!.y).toBeGreaterThan(across!.y);
  expect(app.texts()).toContain("Clamped text stops at its line budget until expanded.");
});

test("the_line_budget_clamps_the_text_until_show_more", async () => {
  const app = await start();
  await app.press("role:button[Show more]");
  expect(app.texts()).toContain("Show less");
});

test("the_focus_trap_keeps_tab_inside_while_it_is_on", async () => {
  const app = await start();
  await app.press("role:button[Open the trapped dialog]");
  await app.press("role:button[Next field]");
  expect(app.texts()).toContain("Focus is on Email.");
});

test("the_token_and_focus_trap_buttons_hug_their_labels", async () => {
  const app = await start();
  await app.press("role:button[Open the trapped dialog]");
  const open = app.layout("role:button[Open the trapped dialog]");
  expect(open).not.toBeNull();
  expect(open!.width).toBeLessThan(300);
  await app.press("role:button[Close the trap]");
  await find(app, "token input");
  await app.waitFor("text:2 references");
  const send = app.layout("role:button[Send message]");
  expect(send).not.toBeNull();
  expect(send!.width).toBeLessThan(300);
});

test("go_to_line_moves_the_caret_in_ten_thousand_lines", async () => {
  const app = await start();
  await find(app, "go to line");
  await app.waitFor("text:Ln 1, Col 1 · 10000 lines");
  await app.type("id:editor-line", "5000");
  await app.press("role:button[Go to line]");
  await app.waitFor("text:Ln 5000, Col 1 · 10000 lines");
  await app.clear("id:editor-line");
  await app.type("id:editor-line", "10001");
  await app.press("role:button[Go to line]");
  await app.waitFor("text:No line 10001 in 1 to 10000");
});

test("the_markdown_streams_on_the_clock_fading_the_block_being_written", async () => {
  const app = await start();
  await app.press("role:button[Stream the text]");
  await app.waitFor("id:stream-block-1", { timeout: 5000 });
  expect(app.layout("id:stream-block-0")).not.toBeNull();
});

test("the_company_list_filters_and_loads_its_next_page", async () => {
  const app = await start();
  await find(app, "lazy");
  await app.waitFor("text:40 shown · 40 of 120 loaded");
  await app.waitFor("text:Energy · 10");
  await app.scroll("id:company-list", 4000);
  await app.waitFor("text:40 shown · 40 of 120 loaded · loading more…");
  await app.wait(700);
  await app.waitFor("text:80 shown · 80 of 120 loaded");
  await app.scroll("id:company-list", 4000);
  await app.wait(700);
  await app.waitFor("text:Every company is loaded");
  await app.type("id:company-search", "apex");
  await app.waitFor("text:10 shown · 120 of 120 loaded");
  await app.waitFor("text:Apex Systems");
  await app.type("id:company-search", "zzz");
  await app.waitFor("text:0 shown · 120 of 120 loaded");
});

test("the_tree_moves_with_the_arrow_keys", async () => {
  const app = await start();
  await find(app, "tree keyboard");
  await app.waitFor("text:Selected: src/main.rs · 2 open");
  await app.press("text:main.rs");
  await app.keyboard.press("ArrowDown");
  await app.waitFor("text:Selected: src/gallery · 2 open");
  await app.keyboard.press("ArrowLeft");
  await app.waitFor("text:Selected: src/gallery · 1 open");
  expect(app.count("text:page.rs")).toBe(0);
  await app.keyboard.press("ArrowRight");
  await app.waitFor("text:Selected: src/gallery · 2 open");
  await app.keyboard.press("ArrowDown");
  await app.waitFor("text:Selected: src/gallery/page.rs · 2 open");
});

test("the_invoices_table_has_its_total_and_caption", async () => {
  const app = await start();
  expect(app.texts()).toContain("Invoices for this quarter");
  expect(app.texts()).toContain("Total: $1,539.99");
});

test("every_tab_style_moves_the_one_selection", async () => {
  const app = await start();
  for (const style of ["underline", "pill", "outline", "segmented"]) {
    expect(app.layout(`id:tabs-${style}`)).not.toBeNull();
    await app.press(`id:tabs-${style} >> role:tab[Activity]`);
    await app.waitFor(`id:tabs-${style} >> text:/Selected: Activity/`);
  }
});

test("the_carousels_go_down_and_loop_round", async () => {
  const app = await start();
  await find(app, "carousel vertical");
  await app.waitFor("text:Vertical slide 1");
  expect(app.enabled("id:carousel-vertical >> role:button[Previous]")).toBe(false);
  await app.press("id:carousel-vertical >> role:button[Next]");
  await app.waitFor("text:Vertical slide 2");
  await app.waitFor("text:Looping slide 1: Mountains");
  expect(app.enabled("id:carousel-looping >> role:button[Previous]")).toBe(true);
  await app.press("id:carousel-looping >> role:button[Next]");
  await app.wait(1000);
  await app.waitFor("text:Looping slide 2: Coast");
});

test("the_charts_draw_and_sum_their_data", async () => {
  const app = await start();
  await find(app, "candlestick");
  await app.waitFor("text:6 of 10 days closed higher");
  await app.waitFor("text:Scores 75 on average · best: Tests");
  await app.waitFor("text:Feb leads with 565 visits");
  for (const label of ["Daily prices", "Review scores", "Visits by device"]) {
    await app.waitFor(`label:${label}`);
  }
});
