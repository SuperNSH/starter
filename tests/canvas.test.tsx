import { expect, open, test, type App } from "nsh/test";
import { pressClear } from "./clear";

async function openPage(width: number, height: number, title: string, platform: "linux" | "ios" = "linux"): Promise<App> {
  const app = await open("..", { platform, width, height, clock: {} });
  await app.waitFor("id:home-scroll");
  await app.press("id:page-canvas");
  await app.waitFor(title);
  return app;
}

async function runFor(app: App, ms: number): Promise<void> {
  await app.wait(ms);
}

function numberAfter(app: App, prefix: string): number | undefined {
  for (const text of app.texts()) {
    if (text.startsWith(prefix)) {
      const n = Number(text.slice(prefix.length));
      if (!Number.isNaN(n)) return n;
    }
  }
  return undefined;
}

const phone = (): Promise<App> => openPage(390, 3200, "text:Sketch");

test("a_dragged_stroke_stays_and_undo_removes_it", async () => {
  const app = await phone();
  await app.waitFor("text:/^0 strokes/");
  await app.drag("id:sketch", { x: 90, y: 50 });
  await app.waitFor("text:/^1 strokes/");
  await app.press("text:Undo");
  await app.waitFor("text:/^0 strokes/");
});

test("the_drawing_survives_a_re_layout", async () => {
  const app = await phone();
  await app.waitFor("text:/^0 strokes/");
  await app.drag("id:sketch", { x: 40, y: 30 });
  await app.waitFor("text:/^1 strokes/");
  await app.setViewport(760, 3200);
  await app.waitFor("text:/^1 strokes/");
  expect(app.count("text:/^1 strokes/")).toBe(1);
});

test("the_charts_redraw_when_the_data_changes", async () => {
  const app = await phone();
  await app.waitFor("text:/^batch #7 ·/");
  await app.press("text:New data");
  await app.waitFor("text:/^batch #8 ·/");
});

test("the_frame_loop_advances_on_the_manual_clock_and_a_pause_holds_it", async () => {
  const app = await phone();
  await app.waitFor("text:/^tick /");
  await app.press("id:sim-toggle >> text:Pause");
  await app.press("id:frame-loop-reset >> text:Reset");
  await app.waitFor("text:tick 0");
  await app.press("id:sim-toggle >> text:Play");
  await runFor(app, 1000);
  const played = numberAfter(app, "tick ") ?? 0;
  expect(played >= 25).toBe(true);
  await app.press("id:sim-toggle >> text:Pause");
  await runFor(app, 1000);
  expect(numberAfter(app, "tick ")).toBe(played);
});

test("the_shader_compiles_and_its_children_draw_over_it", async () => {
  const app = await phone();
  await app.waitFor("text:Aurora — WGSL over this box");
  expect(app.shows("Shader unavailable")).toBe(false);
  await app.press("id:shader-pause >> text:Pause");
  await app.waitFor("text:Resume");
});

test("posting_to_the_web_view_page_records_the_message", async () => {
  const app = await phone();
  await app.waitFor("text:Post to the page");
  expect(app.texts().filter((text) => text === "—")).toEqual([]);
  await pressClear(app, "id:page-scroll", "id:post-to-page");
  await app.waitFor("text:hi #1");
});

test("the_world_board_pans_zooms_and_selects_a_node_at_zoom", async () => {
  const app = await phone();
  await app.waitFor("text:/^world 100% · pan 0, 0$/");
  await app.drag("id:world-board", { x: 60, y: 0 });
  await app.waitFor("text:/^world 100% · pan 60, 0$/");
  await app.press("text:Zoom in");
  await app.waitFor("text:/^world 125% · pan 75, 0$/");
  await app.drag("id:world-board", { x: -100, y: 0 });
  await app.waitFor("text:/^center 20, 0 · under: Notes$/");
  await app.press("text:Zoom in");
  await app.waitFor("text:/^world 156% · pan -31, 0$/");
  await app.waitFor("text:/^center 20, 0 · under: Notes$/");
  await app.drag("id:world-board", { x: 30, y: 0 });
  await app.waitFor("text:/^selected: Notes · 89, 0$/");
});

test("zooming_past_the_limit_keeps_the_center_on_its_world_point", async () => {
  const app = await phone();
  await app.waitFor("text:/^world 100% · pan 0, 0$/");
  await app.drag("id:world-board", { x: 60, y: 0 });
  await app.waitFor("text:/^center -60, 0 /");
  for (let i = 0; i < 7; i++) await app.press("text:Zoom in");
  await app.waitFor("text:/^world 400% /");
  await app.waitFor("text:/^center -60, 0 /");
});

test("the_shape_editor_selects_moves_and_resizes", async () => {
  const app = await phone();
  await app.waitFor("text:selected bounds: none");
  await app.drag("id:shape-edit", { x: 40, y: 0 });
  await app.waitFor("text:selected bounds: 54, 90 · 150 × 84");
  await app.drag("id:shape-edit", { x: 0, y: 18 });
  await app.waitFor("text:selected bounds: 54, 108 · 150 × 84");
  await app.drag("id:shape-edit", { x: -40, y: 0 });
  await app.waitFor("text:selected bounds: 14, 108 · 150 × 84");
  await app.drag("id:shape-edit", { x: 40, y: 0 });
  await app.waitFor("text:selected bounds: 14, 108 · 188 × 84");
  await app.press("id:shape-edit-reset >> text:Reset");
  await app.waitFor("text:selected bounds: none");
});

test("a_drag_off_the_bezier_handles_scrolls_the_page", async () => {
  const app = await openPage(390, 3200, "text:Sketch", "ios");
  await app.waitFor("text:c1 164, 120 · c2 250, 190");
  await app.drag("id:bezier", { x: 80, y: 0 });
  const top = (): number | undefined => app.layout("id:bezier")?.y;
  const before = top();
  const readout = app.texts().find((text) => text.startsWith("c1 "));
  await app.drag("id:bezier", { x: 0, y: -150 });
  expect(top()).not.toBe(before);
  expect(app.texts().find((text) => text.startsWith("c1 "))).toBe(readout);
});

test("the_bezier_editor_drags_a_control_point_and_reset_restores_it", async () => {
  const app = await phone();
  await app.waitFor("text:c1 164, 120 · c2 250, 190");
  await app.drag("id:bezier", { x: 30, y: -20 });
  await app.waitFor("text:c1 192, 100 · c2 250, 190");
  await app.press("id:bezier-reset >> text:Reset");
  await app.waitFor("text:c1 164, 120 · c2 250, 190");
});

test("the_node_graph_moves_a_node_and_marquee_selects_two", async () => {
  const app = await phone();
  await app.waitFor("text:0 selected");
  await app.drag("id:node-graph", { x: 30, y: 10 });
  await app.waitFor("text:1 selected");
  await app.waitFor("text:first node 146, 130");
  await app.drag("id:node-graph", { x: -100, y: 40 });
  await app.waitFor("text:first node 46, 170");
  await app.drag("id:node-graph", { x: 180, y: -80 });
  await app.waitFor("text:2 selected");
  await app.press("id:node-graph-reset >> text:Reset");
  await app.waitFor("text:0 selected");
  await app.waitFor("text:first node 116, 120");
});

test("the_particle_field_advances_on_the_clock_and_a_pause_holds_it", async () => {
  const app = await phone();
  await app.waitFor("text:/^48 dots · tick /");
  await app.press("id:particles-toggle >> text:Pause");
  await app.press("id:particles-reset >> text:Reset");
  await app.waitFor("text:48 dots · tick 0");
  await app.press("id:particles-toggle >> text:Play");
  await runFor(app, 1000);
  const played = numberAfter(app, "48 dots · tick ") ?? 0;
  expect(played >= 25).toBe(true);
  await app.press("id:particles-toggle >> text:Pause");
  await runFor(app, 1000);
  expect(numberAfter(app, "48 dots · tick ")).toBe(played);
});

test("the_text_and_image_specimens_draw_and_report_their_canvas", async () => {
  const app = await phone();
  await app.waitFor("text:glyphs shape through the engine; the rules mark their baselines");
  await app.waitFor("text:/^128 × 64 drawn at 1×, 2× and as a right-half crop · canvas \\d+ × 300$/");
});

test("the_shared_board_peers_ride_the_clock_and_a_drag_selects_a_card", async () => {
  const app = await phone();
  await app.waitFor("text:/^2 demo peers orbit the board; peer 1 nudges its card · tick /");
  await app.drag("id:collab-board", { x: 25, y: 10 });
  await app.waitFor("text:selected: Plan");
  await runFor(app, 2000);
  const moved = numberAfter(app, "2 demo peers orbit the board; peer 1 nudges its card · tick ") ?? 0;
  expect(moved >= 30).toBe(true);
});
