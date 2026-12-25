import { expect, open, test } from "nsh/test";
import type { App } from "nsh/test";

async function start(width = 900, height = 2400): Promise<App> {
  return open("./gallery_app.tsx", { platform: "macos", width, height, clock: {} });
}

async function startTall(): Promise<App> {
  return start(1200, 16000);
}

async function flick(app: App, points: number): Promise<void> {
  await app.scroll("id:gallery-scroll", points);
}

async function gone(app: App, selector: string): Promise<void> {
  await app.waitFor(selector, { state: "gone", timeout: 1000 });
}

test("the_gallery_sections_render", async () => {
  const app = await start();
  for (const section of ["Buttons", "Fields", "Controls", "Choices from a list", "Pickers", "Overlays", "Data views", "Surfaces"]) {
    await app.waitFor(`text:${section}`);
  }
});

test("a_press_flips_the_switch", async () => {
  const app = await start();
  await app.waitFor("text:Wi-Fi is on");
  await flick(app, 1100);
  await app.press("role:switch[Wi-Fi]");
  await app.waitFor("text:Wi-Fi is off");
  await app.press("role:switch[Wi-Fi]");
  await app.waitFor("text:Wi-Fi is on");
});

test("tabs_move_the_selection", async () => {
  const app = await start();
  await app.waitFor("text:Showing Overview");
  await app.press("id:selection-tabs >> role:tab[Activity]");
  await app.waitFor("text:Showing Activity");
  await app.press("id:selection-tabs >> role:tab[Logs]");
  await app.waitFor("text:Showing Logs");
});

test("the_radio_group_picks_one", async () => {
  const app = await start();
  await app.waitFor("text:2 of 2 selected, plan Standard");
  await flick(app, 1200);
  await app.press("role:radio[Pro]");
  await app.waitFor("text:2 of 2 selected, plan Pro");
  const android = await open("./gallery_app.tsx", { platform: "android", width: 900, height: 2400, clock: {} });
  await android.waitFor("text:2 of 2 selected, plan Standard");
  await android.nativeEvent("id:gallery-plan", "change", { index: 2 });
  await android.waitFor("text:2 of 2 selected, plan Pro");
  const drawn = await open("./gallery_app.tsx", { platform: "windows", width: 900, height: 2400, clock: {} });
  await drawn.waitFor("text:2 of 2 selected, plan Standard");
  await flick(drawn, 1200);
  await drawn.press("role:radio[Pro]");
  await drawn.waitFor("text:2 of 2 selected, plan Pro");
});

test("the_tri_state_checkbox_selects_all_or_none", async () => {
  const app = await start();
  await app.waitFor("text:2 of 2 selected, plan Standard");
  await flick(app, 1200);
  await app.press("role:checkbox[Select all]");
  await app.waitFor("text:0 of 2 selected, plan Standard");
});

test("the_inline_palette_does_not_take_the_focus", async () => {
  const app = await start();
  await app.waitFor("id:gallery-palette");
  await app.waitFor("text:Type a command…");
  await app.keyboard.press("q");
  expect(app.value("text:Type a command…")).toBe("");
});

test("a_checkbox_shows_its_mark_only_while_checked", async () => {
  const app = await start();
  await app.waitFor("text:2 of 2 selected, plan Standard");
  await flick(app, 1200);
  const box = "role:checkbox[Subscribe to the changelog]";
  expect(app.accessibility(box)!.checked).toBe("false");
  await app.press(box);
  expect(app.accessibility(box)!.checked).toBe("true");
});

test("the_dialog_card_opens_and_cancels", async () => {
  const app = await start();
  await app.waitFor("text:Overlays");
  await flick(app, 2400);
  await app.press("role:button[Open dialog]");
  await app.waitFor("text:Delete the draft?");
  await app.press("role:button[Cancel]");
  await gone(app, "text:Delete the draft?");
  await app.press("role:button[Open dialog]");
  await app.waitFor("text:Delete the draft?");
  await app.keyboard.press("Escape");
  await gone(app, "text:Delete the draft?");
  await app.press("role:button[Open dialog]");
  await app.waitFor("text:Delete the draft?");
});

test("the_dialog_card_confirms_the_deletion", async () => {
  const app = await start();
  await app.waitFor("text:Overlays");
  await flick(app, 2400);
  expect(app.enabled("role:button[Delete draft…]")).toBe(true);
  await app.press("role:button[Open dialog]");
  await app.waitFor("text:Delete the draft?");
  await app.press("role:button[Delete]");
  await gone(app, "text:Delete the draft?");
  await app.waitFor("text:Draft deleted");
  await app.wait(6000);
  await gone(app, "text:Draft deleted");
  app.onDialog(() => "Delete");
  await app.press("role:button[Delete draft…]");
  await app.waitFor("text:Draft deleted");
});

test("the_primary_button_counts_its_presses", async () => {
  const app = await start();
  await app.waitFor("text:Primary pressed 0 times");
  await app.press("role:button[Primary]");
  await app.waitFor("text:Primary pressed 1 times");
});

test("a_notify_shows_a_toast_that_times_out", async () => {
  const app = await start();
  await app.waitFor("text:Overlays");
  await flick(app, 2400);
  await app.press("role:button[Notify]");
  await app.waitFor("text:This is a notification");
  await app.wait(6000);
  await gone(app, "text:This is a notification");
});

test("pagination_moves_the_page", async () => {
  const app = await start();
  await app.waitFor("text:Page 2 of 12");
  await flick(app, 4200);
  await app.press("role:button[3]");
  await app.waitFor("text:Page 3 of 12");
});

test("typing_reaches_the_text_field", async () => {
  const app = await start();
  await app.waitFor("text:Display name");
  await app.type("text:Ada Lovelace", "Mira Ortega");
  await app.waitUntil(() => app.texts().some((text) => text.startsWith("Mira Ortega ")), { timeout: 2000 });
});

test("the_page_sheet_opens_and_closes_on_back", async () => {
  const app = await start();
  await app.waitFor("text:Overlays");
  await flick(app, 2400);
  await app.press("role:button[Open page sheet]");
  await app.waitFor("text:Invite a teammate");
  await app.back();
  await gone(app, "text:Invite a teammate");
});

test("the_filters_sheet_opens_from_its_button_and_closes_on_back", async () => {
  const app = await start();
  await app.waitFor("text:Overlays");
  await flick(app, 2400);
  await app.press("role:button[Filters sheet]");
  await app.waitFor("role:switch[Only unread]");
  await app.back();
  await gone(app, "role:switch[Only unread]");
});

test("the_context_menu_opens_on_a_right_click", async () => {
  const app = await start();
  await app.waitFor("text:Right-click (or hold) this card for its commands.");
  await flick(app, 2400);
  await app.rightClick("text:Right-click (or hold) this card for its commands.");
  await app.waitFor("text:Duplicate card");
});

test("the_full_dialog_closes_from_its_own_button", async () => {
  const app = await start();
  await app.waitFor("text:Overlays");
  await flick(app, 2400);
  await app.press("role:button[Open full dialog]");
  await app.waitFor("text:Review required");
  await app.press("role:button[Done]");
  await gone(app, "text:Review required");
  await app.press("role:button[Open full dialog]");
  await app.waitFor("text:Review required");
  await app.keyboard.press("Escape");
  await gone(app, "text:Review required");
  await app.press("role:button[Open full dialog]");
  await app.waitFor("text:Review required");
});

test("a_nav_row_press_selects_it", async () => {
  const app = await start();
  await app.waitFor("text:Navigation rows");
  await app.waitFor("text:Home row selected");
  await app.press("id:nav-inbox");
  await app.waitFor("text:Inbox row selected");
  await app.press("id:nav-reports");
  await app.waitFor("text:Reports row selected");
  await app.press("role:button[Quarterly report]");
  await app.waitFor("text:Record row selected");
});

test("the_gallery_renders_at_desktop_width", async () => {
  const app = await start(1200, 800);
  await app.waitFor("id:gallery-scroll");
  for (const section of ["Buttons", "Controls", "Overlays", "Surfaces", "Data views"]) {
    await app.waitFor(`text:${section}`);
  }
  await app.waitUntil(() => app.texts().some((text) => text.startsWith("Every control of the app's own library")));
});

test("the_added_sections_render", async () => {
  const app = await startTall();
  for (const section of ["Layout", "Loading", "Messaging", "Media", "Markdown", "Theme"]) {
    await app.waitFor(`text:${section}`);
  }
});

test("loading_states_resolve_on_the_clock", async () => {
  const app = await startTall();
  await app.waitFor("text:Loading profile…");
  await app.waitFor("id:loading-skeleton");
  await app.press("label:Save changes");
  await app.waitFor("text:Saving…");
  await app.press("text:Start upload");
  await app.wait(2500);
  await app.waitFor("text:Saved 1×");
  await app.waitFor("text:Upload complete");
  await app.waitFor("text:Profile loaded");
  await app.waitFor("text:Rear admiral · compilers");
  await app.press("text:Reload profile");
  await app.waitFor("text:Loading profile…");
  await app.press("text:Run a report");
  await app.waitFor("text:1 report ready");
});

test("the_markdown_sample_renders_every_block_and_follows_edits", async () => {
  const app = await startTall();
  for (const shown of ["Release notes", "Highlights", "Recycled rows keep their state by id", "Run the tests", "Measure before you cache.", "let rows = list(count, row);", "Platform", "Shipped", "Thanks to everyone who filed issues."]) {
    await app.waitFor(`id:markdown-preview >> text:${shown}`);
  }
  await app.press("id:markdown-preview >> text:NSH docs");
  expect(app.openedUrls()).toContain("https://nsh.dev");
  await app.clear("id:markdown-source");
  await app.type("id:markdown-source", "## Fresh title\n\n- one item");
  await app.waitFor("id:markdown-preview >> text:Fresh title");
  await app.waitFor("id:markdown-preview >> text:one item");
  await gone(app, "id:markdown-preview >> text:Highlights");
});

test("the_theme_section_names_every_token_and_follows_the_appearance", async () => {
  const app = await startTall();
  for (const token of ["background", "primary-foreground", "destructive-foreground", "success", "chart-5", "sidebar-ring"]) {
    await app.waitFor(`text:${token}`);
  }
  await app.waitFor("text:Showing the light values");
  await app.press("text:Toggle appearance");
  await app.waitFor("text:Showing the dark values");
  await app.waitUntil(() => app.texts().some((text) => text.startsWith("xl · 20 pt")));
});

test("messaging_marks_read_reacts_and_gets_a_reply", async () => {
  const app = await startTall();
  await app.waitFor("text:9+");
  await app.waitFor("text:Ada Lovelace · 15 unread in all");
  await app.press("label:Design");
  await app.waitFor("text:Design · 3 unread in all");
  await gone(app, "text:9+");
  await app.press("label:Like message 1");
  await app.waitFor("label:Like message 1 >> text:2");
  await app.type("text:Write a message", "Hello team");
  await app.press("id:messaging-thread >> text:Send");
  await app.waitFor("id:messaging-thread >> text:Hello team");
  await app.waitFor("text:Ada is typing…");
  await app.wait(2000);
  await app.waitFor("text:Got it, thanks!");
  await gone(app, "text:Ada is typing…");
});

test("media_selects_a_tile_and_removes_an_attachment", async () => {
  const app = await startTall();
  await app.waitFor("text:Showing Square · 1 of 6 · ratio 1.00");
  const square = app.layout("id:media-tile")!;
  expect(square.width).toBe(square.height);
  await app.press("label:Wide 16:9");
  await app.waitFor("text:Showing Wide 16:9 · 3 of 6 · ratio 1.78");
  expect(Math.abs(app.layout("id:media-tile")!.width / app.layout("id:media-tile")!.height - 16 / 9)).toBeLessThan(0.02);
  await app.waitFor("text:3 attachments");
  await app.press("label:Remove hero.png");
  await app.waitFor("text:2 attachments");
  await gone(app, "text:hero.png");
});

test("the_breadcrumb_walks_back_up_the_path", async () => {
  const app = await startTall();
  await app.waitFor("text:At Settings");
  await app.press("id:layout-breadcrumb >> label:Projects");
  await app.waitFor("text:At Projects");
  await app.press("id:layout-breadcrumb >> label:Home");
  await app.waitFor("text:At Home");
  await app.waitFor("id:layout-grid >> text:$48.2k");
});

test("the_multiline_field_keeps_its_four_line_floor", async () => {
  const app = await start();
  await app.waitFor("id:gallery-multiline");
  const field = app.layout("id:gallery-multiline");
  expect(field).not.toBeNull();
  expect(field!.height).toBeGreaterThanOrEqual(96);
});

test("the_gallery_is_a_hub_of_groups_that_each_open_their_own_screen", async () => {
  const app = await open("..", { platform: "macos", width: 1280, height: 900, clock: { time: 0 } });
  await app.press("id:nav-gallery");
  await app.waitFor("id:gallery-group-3");
  expect(app.count("id:gallery-section-overlays")).toBe(0);
  expect(app.shows("text:Buttons, switches and toolbars")).toBe(true);
  await app.press("id:gallery-group-3");
  await app.waitFor("id:gallery-section-overlays");
  expect(app.count("id:gallery-section-buttons")).toBe(0);
  expect(app.shows("id:page-header >> text:Overlays and alerts")).toBe(true);
});

test("a_page_with_a_dock_opens_at_its_top", async () => {
  const app = await open("..", { clock: { time: 0 }, width: 1280, height: 800, platform: "macos", storage: {} });
  await app.waitFor("id:nav-gallery");
  await app.press("id:nav-gallery");
  await app.waitFor("id:gallery-group-5");
  await app.press("id:gallery-group-5");
  for (let step = 0; step < 10; step++) await app.wait(100);
  expect(app.layout("text:Search sections")!.y).toBeGreaterThan(0);
});

test("avatars_show_presence_and_the_group_counts_the_rest", async () => {
  const app = await startTall();
  for (const presence of ["online", "away", "offline"]) expect(app.count(`id:presence-${presence}`)).toBe(1);
  await app.waitFor("text:+2");
});

test("danger_looks_the_same_in_glass_and_classic", async () => {
  const fills: (string | null | undefined)[] = [];
  for (const style of ["glass", "classic"]) {
    const app = await open("..", { clock: { time: 0 }, width: 1280, height: 800, platform: "macos", storage: { "app.config": JSON.stringify({ schema_version: 2, interface_style: style }) } });
    await app.setColorScheme("dark");
    await app.waitFor("id:nav-gallery");
    await app.press("id:nav-gallery");
    await app.waitFor("id:gallery-group-1");
    await app.press("id:gallery-group-1");
    await app.waitFor("role:button[Danger]");
    fills.push(app.viewStyle("role:button[Danger]")?.backgroundColor);
  }
  expect(fills[0]).toMatch(/^#/);
  expect(fills[0]).toBe(fills[1]);
});

test("short_fields_and_buttons_share_a_row", async () => {
  const app = await start(1280, 16000);
  await app.waitFor("text:Display name");
  const pairs = [
    ["text:Display name", "text:Password"],
    ["text:Fruit", "text:Tags >> nth=0"],
    ["role:button[Enable the delete below]", "role:button[Delete account]"],
  ];
  for (const [left, right] of pairs) {
    const a = app.layout(left)!;
    const b = app.layout(right)!;
    expect(b.x).toBeGreaterThan(a.x);
    expect(Math.abs(b.y + b.height / 2 - (a.y + a.height / 2))).toBeLessThan(2);
  }
  expect(app.layout("id:gallery-color")!.width).toBeLessThanOrEqual(360);
});
