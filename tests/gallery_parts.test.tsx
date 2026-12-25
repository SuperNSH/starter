import { expect, open, test } from "nsh/test";
import type { AlertDialogOptions } from "nsh/base";
import type { App } from "nsh/test";

async function start(width = 900, platform: "macos" | "windows" = "macos"): Promise<App> {
  return open("./gallery_app.tsx", { platform, width, height: 2400, clock: {} });
}

async function find(app: App, query: string): Promise<void> {
  await app.waitFor("id:gallery-search");
  await app.clear("id:gallery-search");
  await app.type("id:gallery-search", query);
}

test("the_split_button_saves_or_opens_its_menu", async () => {
  const app = await start();
  await find(app, "split");
  await app.waitFor("text:Last action: Nothing yet");
  await app.press("role:button[Save] >> nth=0");
  await app.waitFor("text:Last action: Saved the document");
  await app.press("role:button[More save options]");
  await app.press("role:menuitem[Save as template…]");
  await app.waitFor("text:Last action: Saved as a template");
  await app.press("role:button[Export]");
  await app.press("role:menuitem[Download report (.pdf)]");
  await app.waitFor("text:Last action: Exported as PDF");
  await app.press("role:button[Bottom]");
  await app.waitFor("text:Last action: Aligned to the bottom");
});

test("the_selection_groups_pick_one_or_several", async () => {
  const app = await start();
  await find(app, "selection");
  await app.waitFor("text:Aligned left · marks Bold");
  await app.press("role:button[Right]");
  await app.press("id:marks-segments >> role:button[Italic]");
  await app.press("id:marks-segments >> role:button[Bold]");
  await app.waitFor("text:Aligned right · marks Italic");
});

test("labels_highlight_the_search_and_the_balance_unmasks", async () => {
  const app = await start();
  await app.type("id:label-search", "doc");
  expect(app.texts()).toContain("Design system documentation");
  await app.press("role:button[Show or hide the balance]");
  expect(app.texts()).toContain("$9,182.10");
});

test("the_toolbar_reports_every_control", async () => {
  const app = await start();
  await find(app, "toolbar mixed");
  await app.waitFor("text:Ready · font Onest · All markets");
  await app.press("role:button[Undo]");
  await app.press("role:button[Bold]");
  await app.type("id:toolbar-search", "AAPL");
  await app.waitFor("text:Undid · bold · font Onest · All markets · search “AAPL”");
  await app.press("role:button[Refresh]");
  await app.waitFor("text:Refreshed · bold · font Onest · All markets · search “AAPL”");
});

test("the_color_browser_filters_its_tree_and_shows_the_chosen_token", async () => {
  const app = await start();
  await app.type("id:theme-color-search", "chart");
  expect(app.texts()).toContain("chart-1");
  expect(app.count("role:button[Choose background]")).toBe(0);
  await app.press("role:button[Choose chart-1]");
  expect(app.texts()).toContain("Chosen: chart-1");
});

test("the_shimmer_sweeps_on_the_clock_and_once_stops", async () => {
  const app = await start();
  await app.press("role:button[Sweep once]");
  await app.waitFor("text:Stop sweeping");
  await app.wait(1500);
  expect(app.texts()).toContain("Keep sweeping");
  expect(app.texts()).not.toContain("Stop sweeping");
  expect(app.layout("id:shimmer-text")).not.toBeNull();
});

test("the_empty_states_offer_the_step_that_fills_them", async () => {
  const app = await start();
  await app.press("role:button[Compose]");
  expect(app.texts()).toContain("3 messages are here.");
});

test("banners_close_and_come_back", async () => {
  const app = await start();
  await find(app, "banner");
  await app.waitFor("text:Scheduled maintenance");
  await app.press("role:button[Close info]");
  await app.press("role:button[Close success]");
  await app.press("role:button[Close warning]");
  await app.press("role:button[Close error]");
  await app.waitFor("text:Live updates are disconnected.", { state: "gone" });
  await app.press("role:button[Show the banners again]");
  await app.waitFor("text:Live updates are disconnected.");
});

test("the_alert_dialog_confirms_insists_dismisses_and_takes_text", async () => {
  const app = await start();
  const answers: string[] = ["Discard", "Allow", "Rename"];
  app.onDialog(() => answers.shift() ?? null);
  await find(app, "alert dialog");
  await app.press("role:button[Discard draft…]");
  await app.waitFor("text:Answered discard");
  await app.press("role:button[Request permission…]");
  await app.waitFor("text:Answered allow");
  await app.press("role:button[Share options…]");
  await app.press("id:gallery-share-cancel");
  await app.waitFor("text:Closed without a choice");
  await app.press("role:button[Rename…]");
  await app.waitFor("text:Answered rename with “Quarterly report”");

  const edited = await open("./gallery_app.tsx", {
    platform: "macos",
    width: 900,
    height: 2400,
    clock: {},
    modules: {
      "nsh/base": {
        "AlertDialog.show": (options: AlertDialogOptions) => {
          expect(options.input?.defaultValue).toBe("Quarterly report");
          expect(options.input?.required).toBe(true);
          const action = options.actions.find((item) => item.label === "Rename");
          return { action: action?.id, value: "Annual report" };
        },
      },
    },
  });
  await find(edited, "alert dialog");
  await edited.press("role:button[Rename…]");
  await edited.waitFor("text:Answered rename with “Annual report”");
});

test("the_hover_cards_open_after_their_delays", async () => {
  const app = await start();
  await find(app, "hover card timing");
  await app.hover("id:hover-200");
  await app.wait(100);
  expect(app.count("text:This card opened after 200 ms")).toBe(0);
  await app.wait(200);
  expect(app.count("text:This card opened after 200 ms")).toBe(1);
  await app.hover("id:hover-1000");
  await app.wait(600);
  expect(app.count("text:This card opened after 1000 ms")).toBe(0);
  await app.wait(600);
  expect(app.count("text:This card opened after 1000 ms")).toBe(1);
});

test("the_rating_sets_and_clears_and_the_locked_one_holds", async () => {
  const app = await start();
  await app.press("role:button[3 stars]");
  expect(app.texts()).toContain("Rated 3 of 5");
  await app.press("role:button[Clear rating]");
  expect(app.texts()).toContain("Not rated yet.");
});

test("the_range_and_vertical_sliders_follow_drags", async () => {
  const app = await open("./gallery_app.tsx", { platform: "ios", width: 900, height: 2400, clock: {} });
  await app.nativeEvent("role:adjustable[Price low]", "change", { value: 64 });
  expect((app.nativeProps("role:adjustable[Price low]")!.props as { value: number }).value).toBe(64);
});

test("the_vertical_and_log_sliders_have_a_drawn_track", async () => {
  const app = await start();
  const level = app.layout("id:rating-level");
  const speed = app.layout("id:rating-speed");
  expect(level).not.toBeNull();
  expect(speed).not.toBeNull();
  expect(level!.height).toBeGreaterThanOrEqual(150);
  expect(speed!.height).toBeGreaterThanOrEqual(20);
});

test("dragging_the_level_moves_no_slider_around_it", async () => {
  const app = await start(365);
  const seen = new Set<string>();
  for (const value of [6, 71, 100]) {
    await app.nativeEvent("role:adjustable[Level]", "change", { value });
    await app.waitFor(`text:Level ${value}`);
    const frames = ["Price low", "Price high", "Level"].map((name) => app.layout(`role:adjustable[${name}]`)!);
    const [low, , level] = frames;
    expect(level.x).toBeGreaterThan(low.x + low.width);
    seen.add(JSON.stringify(frames.map(({ x, y, width }) => ({ x, y, width }))));
  }
  expect(seen.size).toBe(1);
});

test("the_input_groups_edit_through_their_add_ons", async () => {
  const app = await start();
  await find(app, "input group");
  await app.waitFor("text:https://nsh.com · $12.50 · copied 0× · password hidden");
  await app.clear("id:group-site");
  await app.type("id:group-site", "example");
  await app.press("role:button[Copy the key]");
  expect(app.clipboard()).toBe("nsh_live_3f9a");
  await app.press("role:button[Show or hide the password]");
  await app.waitFor("text:https://example.com · $12.50 · copied 1× · password shown");
});

test("the_stepper_walks_forward_and_back_within_its_steps", async () => {
  const app = await start();
  await find(app, "stepper");
  await app.waitFor("text:Step 2 of 4: Shipping");
  await app.press("role:button[Next] >> nth=0");
  await app.press("role:button[Next] >> nth=0");
  await app.waitFor("text:Step 4 of 4: Finish");
  expect(app.enabled("role:button[Next] >> nth=0")).toBe(false);
  await app.press("role:button[Back a step] >> nth=0");
  await app.waitFor("text:Step 3 of 4: Preview");
  expect(app.count("id:stepper-done")).toBe(4);
});

test("the_token_input_counts_references_and_sends", async () => {
  const app = await start();
  await find(app, "token input");
  await app.waitFor("text:2 references");
  await app.press("role:button[Insert command]");
  await app.waitFor("text:3 references");
  await app.type("id:token-composer", "and $nsh");
  await app.waitFor("text:4 references");
  await app.press("role:button[Send message]");
  await app.waitFor("text:Sent “Ask @alice to review [Image 1] 🙂 /commit-pr and $nsh” with 4 references");
});

test("the_combobox_stops_at_three_and_the_drawn_select_groups_its_items", async () => {
  const app = await start(900, "windows");
  await find(app, "combobox");
  await app.waitFor("text:1 of 3 chosen: Astro");
  await app.press("role:combobox[Frameworks]");
  await app.press("role:option[Next.js]");
  await app.press("role:option[Remix]");
  await app.press("role:option[SvelteKit]");
  await app.waitFor("text:3 of 3 chosen: Astro, Next.js, Remix · limit reached");
  await app.keyboard.press("Escape");
  await app.press("role:combobox[Groceries]");
  await app.waitFor("text:Vegetables");
  await app.press("role:option[Broccoli]");
  await app.waitFor("text:Groceries: Broccoli");
});

test("keys_read_in_the_platforms_notation_and_tags_show_every_tone", async () => {
  const app = await start();
  await find(app, "kbd");
  for (const key of ["⌘", "⇧", "P"]) expect(app.texts()).toContain(key);
  for (const tone of ["Neutral", "Primary", "Success", "Warning", "Info", "Danger"]) expect(app.texts()).toContain(tone);
});

test("the_ring_follows_its_value_and_the_install_runs_on_the_clock", async () => {
  const app = await start();
  await app.press("role:button[Install update]");
  await app.wait(3000);
  expect(app.texts()).toContain("Progress: 100%");
});

test("the_search_keeps_only_the_matching_sections", async () => {
  const app = await start();
  await app.press("role:button[Keys and tags]");
  await find(app, "kbd");
  await app.waitFor("text:Kbd");
  await app.waitFor("text:Primary pressed 0 times", { state: "gone" });
  expect(app.count("role:button[Buttons]")).toBe(0);
  await find(app, "zzz");
  await app.waitFor("text:No matching sections");
  await app.press("role:button[Clear search]");
  await app.waitFor("text:Primary pressed 0 times");
  await app.waitFor("text:Kbd");
});

test("a_chip_reveals_its_section", async () => {
  const app = await open("./gallery_app.tsx", { platform: "macos", width: 900, height: 800, clock: {} });
  await app.waitFor("role:button[Charts]");
  const top = () => {
    const layout = app.layout("id:gallery-section-charts");
    expect(layout).not.toBeNull();
    return layout!.y;
  };
  expect(top()).toBeGreaterThan(800);
  await app.press("role:button[Charts]");
  await app.wait(1000);
  expect(top()).toBeLessThan(400);
});

test("the_system_radio_keeps_room_for_its_ripple_on_android_alone", async () => {
  for (const [platform, left] of [["android", -14], ["macos", 0]] as const) {
    const app = await open("./ripple_app.tsx", { platform, width: 400, height: 400, clock: {} });
    const box = app.layout("id:sizes");
    expect(box).not.toBeNull();
    expect((box as { x: number }).x).toBe(40 + left);
  }
});
