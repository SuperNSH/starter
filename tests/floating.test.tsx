import { expect, open, test } from "nsh/test";
import type { App } from "nsh/test";
import { bringToFront, clampPos, describeDock, place, snap, zOf } from "../src/showcase/floating/geometry";
import type { Dock, Extent, Pos } from "../src/showcase/floating/geometry";
import {
  beginMark,
  countOn,
  defaultLayout,
  defaultPaint,
  extendMark,
  paletteSize,
  parseLayout,
  repaired,
  TITLE_BAR,
  BODY,
} from "../src/showcase/floating/state";
import type { Layout, Paint } from "../src/showcase/floating/state";

const AREA: Extent = { w: 800, h: 500 };
const PANEL: Extent = { w: 200, h: 160 };

async function runFor(app: App, ms: number): Promise<void> {
  for (let left = ms; left > 0; left -= 250) await app.clock!.runFor(Math.min(250, left));
}

function web(storage?: Record<string, string>): Promise<App> {
  return open("./floating_app.tsx", { platform: "web", width: 1024, height: 1600, clock: {}, storage: storage ?? null });
}

function desktop(): Promise<App> {
  return open("./floating_app.tsx", { platform: "macos", width: 1024, height: 1600, clock: {} });
}

function phone(): Promise<App> {
  return open("./floating_app.tsx", { platform: "ios", width: 390, height: 844, clock: {} });
}

test("the_page_opens_with_the_palettes_docked", async () => {
  const app = await web();
  await app.waitFor("text:Tool palettes that float, dock and remember where they were.");
  await app.waitFor("text:Tools: at 8, 8 · docked top left");
  await app.waitFor("text:/^Colors: at \\d+, 8 · docked top right$/");
  await app.waitFor("text:/^Layers: at \\d+, \\d+ · docked bottom right$/");
  await app.waitFor("text:Front: Layers");
});

test("a_drag_moves_a_palette_and_clamps_it_to_the_workspace", async () => {
  const app = await web();
  await app.waitFor("text:Tools: at 8, 8 · docked top left");
  await app.drag("id:floating-handle-tools", { x: 200, y: 150 });
  await app.waitFor("text:Tools: at 208, 158");
  await app.drag("id:floating-handle-tools", { x: -600, y: 0 });
  await app.waitFor("text:Tools: at 8, 158 · docked left");
});

test("a_drop_near_the_bottom_edge_snaps_and_docks", async () => {
  const app = await web();
  await app.waitFor("text:Tools: at 8, 8 · docked top left");
  await app.drag("id:floating-handle-tools", { x: 200, y: 330 });
  await app.waitFor("text:Tools: at 208, 348 · docked bottom");
});

test("a_palette_collapses_closes_and_reopens_from_the_toolbar", async () => {
  const app = await web();
  await app.waitFor("label:Collapse Tools");
  await app.press("label:Collapse Tools");
  await app.waitFor("text:Tools: at 8, 8 · docked top left · collapsed");
  await app.press("label:Expand Tools");
  await app.waitFor("text:Tools: at 8, 8 · docked top left");
  await app.press("label:Close Tools");
  await app.waitFor("text:Tools: closed");
  expect(app.count("id:floating-panel-tools")).toBe(0);
  await app.press("label:Toggle Tools");
  await app.waitFor("text:Tools: at 8, 8 · docked top left");
  await app.waitFor("id:floating-panel-tools");
  await app.waitFor("text:Front: Tools");
});

test("a_press_brings_a_palette_to_the_front", async () => {
  const app = await web();
  await app.waitFor("text:Front: Layers");
  await app.drag("id:floating-handle-tools", { x: 2, y: 0 });
  await app.waitFor("text:Front: Tools");
  await app.press("label:Green");
  await app.waitFor("text:Front: Colors");
});

test("the_palettes_choose_what_the_canvas_draws", async () => {
  const app = await web();
  await app.waitFor("text:Pen · Orange · on Sketch · 0 marks");
  await app.press("label:Green");
  await app.waitFor("text:Color: Green");
  await app.press("label:Brush");
  await app.press("label:Details");
  await app.waitFor("text:Drawing on Details");
  await app.waitFor("text:Brush · Green · on Details · 0 marks");
  await app.drag("id:floating-canvas", { x: 60, y: 20 });
  await app.waitFor("text:Brush · Green · on Details · 1 marks · last in Green");
  expect(app.shows("text:x – · y –")).toBe(false);
  await app.press("label:Eraser");
  await app.drag("id:floating-canvas", { x: 60, y: 20 });
  await app.waitFor("text:Eraser · Green · on Details · 0 marks");
});

test("the_hud_counts_the_canvas_repaints", async () => {
  const app = await web();
  await app.waitFor("text:0 repaints/s");
  await app.drag("id:floating-canvas", { x: 80, y: 40 });
  await runFor(app, 1100);
  await app.waitFor("text:/^[1-9]\\d* repaints\\/s$/");
});

test("a_saved_layout_is_where_the_palettes_open", async () => {
  const saved = JSON.stringify({
    palettes: [{ id: "Tools", pos: { x: 300, y: 200 }, dock: { h: null, v: null }, collapsed: true, open: true }],
    order: ["Colors", "Layers", "Tools"],
  });
  const app = await web({ "floating.layout": saved });
  await app.waitFor("text:Tools: at 300, 200 · collapsed");
  await app.waitFor("text:Front: Tools");
  await app.waitFor("text:/^Colors: at \\d+, 8 · docked top right$/");
});

test("at_phone_width_a_palette_opens_as_a_bottom_sheet", async () => {
  const app = await phone();
  await app.waitFor("text:Pen · Orange · on Sketch · 0 marks");
  expect(app.count("id:floating-panel-colors")).toBe(0);
  await app.press("label:Toggle Colors");
  await app.waitFor("id:sheet-close");
  await app.press("label:Amber");
  await app.waitFor("text:Pen · Amber · on Sketch · 0 marks");
  await app.press("id:sheet-close");
  await app.waitFor("id:sheet-close", { state: "gone", timeout: 2000 });
});

test("a_popped_out_window_switches_click_through_and_level", async () => {
  const app = await desktop();
  await app.waitFor("label:Pop out Tools");
  await app.press("label:Pop out Tools");
  await app.waitFor("text:Tools: in its own window");
  expect(app.windowIds()).toContain("floating-tools");
  await app.waitFor("id:floating-windows >> text:Popped-out windows: take presses, above this app");
  await app.press("role:switch[Click-through]");
  await app.waitFor("id:floating-windows >> text:Popped-out windows: presses pass through, above this app");
  await app.press("role:switch[Always on top]");
  await app.waitFor("id:floating-windows >> text:Popped-out windows: presses pass through, above every app");
  expect(app.windowIds()).toContain("floating-tools");
});

test("a_phone_has_no_window_switches", async () => {
  const app = await phone();
  await app.waitFor("text:Front: Layers");
  expect(app.count("role:switch[Click-through]")).toBe(0);
});

test("a_layout_survives_a_round_trip_and_a_missing_palette_is_repaired", () => {
  const layout: Layout = defaultLayout();
  const colors = layout.palettes.find((p) => p.id === "Colors")!;
  const edited: Layout = {
    ...layout,
    palettes: layout.palettes.map((p) => (p === colors ? { ...p, pos: { x: 40, y: 50 }, dock: { h: null, v: null }, collapsed: true } : p)),
  };
  const back = parseLayout(JSON.stringify(edited));
  expect(back).toEqual(edited);

  const partial = repaired({ palettes: [edited.palettes.find((p) => p.id === "Colors")!], order: ["Colors"] });
  expect(partial.palettes.length).toBe(3);
  expect(partial.order[partial.order.length - 1]).toBe("Colors");
  expect(partial.palettes.find((p) => p.id === "Colors")!.collapsed).toBe(true);
});

test("a_collapsed_palette_is_its_title_bar", () => {
  const p = defaultLayout().palettes.find((item) => item.id === "Tools")!;
  expect(paletteSize(p).h).toBe(TITLE_BAR + BODY.Tools.h);
  expect(paletteSize({ ...p, collapsed: true }).h).toBe(TITLE_BAR);
});

test("marks_take_the_current_swatch_and_layer", () => {
  let paint: Paint = { ...defaultPaint(), swatch: 3, layer: 2 };
  paint = beginMark(paint, [10, 10]);
  paint = extendMark(paint, [20, 12]);
  paint = extendMark(paint, [20, 12]);
  expect(paint.marks.length).toBe(1);
  expect(paint.marks[0].swatch).toBe(3);
  expect(paint.marks[0].layer).toBe(2);
  expect(paint.marks[0].points.length).toBe(2);
});

test("a_rectangle_keeps_two_corners", () => {
  let paint: Paint = { ...defaultPaint(), tool: "rectangle" };
  paint = beginMark(paint, [0, 0]);
  paint = extendMark(paint, [10, 10]);
  paint = extendMark(paint, [40, 30]);
  expect(paint.marks[0].points).toEqual([
    [0, 0],
    [40, 30],
  ]);
});

test("the_eraser_removes_only_the_current_layers_marks", () => {
  let paint: Paint = defaultPaint();
  paint = beginMark(paint, [50, 50]);
  paint = { ...paint, layer: 2 };
  paint = beginMark(paint, [52, 50]);
  paint = { ...paint, tool: "eraser" };
  paint = beginMark(paint, [50, 50]);
  expect(countOn(paint, 1)).toBe(1);
  expect(countOn(paint, 2)).toBe(0);
});

test("clamp_keeps_the_panel_inside", () => {
  expect(clampPos({ x: -40, y: 900 }, PANEL, AREA)).toEqual({ x: 0, y: 340 });
  expect(clampPos({ x: 120, y: 60 }, PANEL, AREA)).toEqual({ x: 120, y: 60 });
});

test("clamp_pins_a_panel_wider_than_the_area_to_its_corner", () => {
  expect(clampPos({ x: 30, y: 30 }, PANEL, { w: 150, h: 100 })).toEqual({ x: 0, y: 0 });
});

test("a_drop_near_an_edge_docks_to_it", () => {
  const [pos, dock] = snap({ x: 590, y: 200 }, PANEL, AREA);
  expect(dock.h).toBe("Right");
  expect(dock.v).toBe(null);
  expect(pos).toEqual({ x: 592, y: 200 });
});

test("a_drop_in_a_corner_docks_both_axes", () => {
  const [pos, dock] = snap({ x: 10, y: 335 }, PANEL, AREA);
  expect(describeDock(dock)).toBe("bottom left");
  expect(pos).toEqual({ x: 8, y: 332 });
});

test("a_drop_in_the_middle_stays_free", () => {
  const [pos, dock] = snap({ x: 300, y: 150 }, PANEL, AREA);
  expect(dock).toEqual({ h: null, v: null });
  expect(pos).toEqual({ x: 300, y: 150 });
  expect(describeDock(dock)).toBe("");
});

test("a_docked_panel_follows_its_edge_when_the_area_resizes", () => {
  const dock: Dock = { h: "Right", v: "Bottom" };
  const origin: Pos = { x: 0, y: 0 };
  expect(place(origin, dock, PANEL, AREA)).toEqual({ x: 592, y: 332 });
  expect(place(origin, dock, PANEL, { w: 400, h: 300 })).toEqual({ x: 192, y: 132 });
});

test("a_press_brings_a_panel_to_the_front", () => {
  const order = ["tools", "colors", "layers"];
  expect(bringToFront(order, "tools")).toBe(true);
  expect(order).toEqual(["colors", "layers", "tools"]);
  expect(bringToFront(order, "tools")).toBe(false);
  expect(zOf(order, "tools")).toBe(3);
  expect(zOf(order, "colors")).toBe(1);
});

test("the_palette_readout_and_the_window_switches_share_a_row_on_a_desktop", async () => {
  const app = await desktop();
  await app.waitFor("id:floating-windows");
  const palettes = app.layout("id:floating-column-palettes")!;
  const windows = app.layout("id:floating-column-windows")!;
  expect(windows.y).toBe(palettes.y);
  expect(windows.x).toBeGreaterThan(palettes.x + palettes.width);
  const alone = await web();
  await alone.waitFor("id:floating-front");
  expect(alone.layout("id:floating-column-palettes")!.width).toBe(alone.layout("id:floating-workspace")!.width);
});

test("the_window_switches_sit_side_by_side", async () => {
  const app = await desktop();
  await app.waitFor("role:switch[Click-through]");
  const through = app.layout("role:switch[Click-through]")!;
  const onTop = app.layout("role:switch[Always on top]")!;
  expect(onTop.y).toBe(through.y);
  expect(onTop.x).toBeGreaterThan(through.x + through.width);
});
