import { expect, open, test } from "nsh/test";
import type { App, OpenOptions, PickFile } from "nsh/test";
import { Bitmap } from "starter-media";
import { canRedo, canUndo, current, jump, newHistory, numberOf, push, redo, undo } from "../src/showcase/image_editor/history";
import { IDENTITY } from "../src/showcase/image_editor/adjust";
import { photoJpg, photoProgressiveJpg } from "./fixtures/jpegs";

const PICK_SAVE = "/Users/example/Desktop/edited.png";

async function runFor(app: App, ms: number): Promise<void> {
  for (let left = ms; left > 0; left -= 250) await app.clock!.runFor(Math.min(250, left));
}

async function until(app: App, check: () => boolean, ms = 1000): Promise<void> {
  for (let left = ms; left > 0 && !check(); left -= 250) await app.clock!.runFor(250);
  expect(check()).toBe(true);
}

async function stroke(app: App, dx: number, dy: number): Promise<void> {
  await app.drag("id:editor-canvas", { x: dx, y: dy });
}

function desktop(options: Pick<OpenOptions, "modules" | "platform"> = {}): Promise<App> {
  return open("./image_editor_app.tsx", { platform: "macos", width: 1024, height: 2000, clock: {}, ...options });
}

function phone(): Promise<App> {
  return open("./image_editor_app.tsx", { platform: "ios", width: 390, height: 2000, clock: {} });
}

function readoutOf(app: App): string {
  return app.texts().find((t) => t.includes(" px · zoom ")) ?? "";
}

test("the_page_opens_on_a_generated_image", async () => {
  const app = await desktop();
  await app.waitFor("text:/^240 × 160 px · zoom/");
  await app.waitFor("id:editor-history >> text:Generated image");
  expect(app.enabled("text:Undo")).toBe(false);
});

test("a_brush_stroke_is_a_step_that_undoes_and_redoes", async () => {
  const app = await desktop();
  await app.waitFor("text:/^240 × 160 px/");
  await stroke(app, 60, 20);
  await app.waitFor("id:editor-history >> text:Brush");
  await app.waitFor("text:Brush · step added");
  await app.press("text:Undo");
  await until(app, () => app.enabled("text:Redo"));
  expect(app.enabled("text:Undo")).toBe(false);
  await app.press("text:Redo");
  await until(app, () => app.enabled("text:Undo"));
  expect(app.enabled("text:Redo")).toBe(false);
});

test("shapes_and_fill_each_add_a_step", async () => {
  const app = await desktop();
  await app.waitFor("text:/^240 × 160 px/");
  for (const [tool, step] of [
    ["Line", "Line"],
    ["Rectangle", "Rectangle"],
    ["Ellipse", "Ellipse"],
  ]) {
    await app.press(`id:editor-tools >> text:${tool}`);
    await stroke(app, 50, 30);
    await app.waitFor(`id:editor-history >> text:${step}`);
  }
  await app.press("label:Chart 3");
  await app.press("id:editor-tools >> text:Fill");
  await stroke(app, 1, 0);
  await app.waitFor("id:editor-history >> text:Fill");
});

test("rotating_swaps_the_sides_and_flips_keep_them", async () => {
  const app = await desktop();
  await app.waitFor("text:/^240 × 160 px/");
  await app.press("text:Rotate right");
  await app.waitFor("text:/^160 × 240 px/");
  await app.press("text:Flip H");
  await app.press("text:Flip V");
  await app.waitFor("id:editor-history >> text:Flip vertical");
  expect(readoutOf(app).startsWith("160 × 240 px")).toBe(true);
  await app.press("text:Rotate left");
  await app.waitFor("text:/^240 × 160 px/");
});

test("a_crop_waits_for_apply_then_shrinks_the_document", async () => {
  const app = await desktop();
  await app.waitFor("text:/^240 × 160 px/");
  await app.press("id:editor-tools >> text:Crop");
  await app.waitFor("text:Drag over the image to crop");
  expect(app.enabled("text:Apply crop")).toBe(false);
  await stroke(app, 80, 50);
  await app.waitFor("text:/^Crop to \\d+ × \\d+$/");
  expect(readoutOf(app).startsWith("240 × 160 px")).toBe(true);
  await app.press("text:Apply crop");
  await app.waitFor("id:editor-history >> text:Crop");
  expect(readoutOf(app).startsWith("240 × 160")).toBe(false);
});

test("a_pending_crop_does_not_survive_a_new_image", async () => {
  const app = await desktop();
  await app.waitFor("text:/^240 × 160 px/");
  await app.press("text:Rotate right");
  await app.waitFor("text:/^160 × 240 px/");
  await app.press("id:editor-tools >> text:Crop");
  await stroke(app, 60, 400);
  await app.waitFor("text:/^Crop to \\d+ × \\d+$/");
  await app.press("text:New image");
  await app.waitFor("text:/^240 × 160 px/");
  expect(app.enabled("text:Apply crop")).toBe(false);
});

test("going_back_in_the_history_list_keeps_the_later_steps", async () => {
  const app = await desktop();
  await app.waitFor("text:/^240 × 160 px/");
  await app.press("text:Rotate right");
  await app.waitFor("text:/^160 × 240 px/");
  await app.press("id:editor-history >> text:Generated image");
  await app.waitFor("text:/^240 × 160 px/");
  expect(app.shows("Rotate right")).toBe(true);
  expect(app.enabled("text:Redo")).toBe(true);
});

test("adjustments_preview_compare_and_bake", async () => {
  const app = await desktop();
  await app.waitFor("text:Showing after · none");
  expect(app.enabled("text:Apply adjustments")).toBe(false);
  await app.press("label:Grayscale");
  await app.waitFor("text:Showing after · grayscale");
  await app.press("label:Show before");
  await app.waitFor("text:Showing before · grayscale");
  await app.press("text:Apply adjustments");
  await app.waitFor("id:editor-history >> text:Adjust: grayscale");
  await app.waitFor("text:Showing after · none");
});

test("undo_and_redo_bring_the_adjustment_controls_with_the_document", async () => {
  const app = await desktop();
  await app.waitFor("text:Showing after · none");
  await app.press("label:Grayscale");
  await app.press("text:Apply adjustments");
  await app.waitFor("id:editor-history >> text:Adjust: grayscale");
  await app.waitFor("text:Showing after · none");
  await app.press("text:Undo");
  await app.waitFor("text:Showing after · grayscale");
  await app.waitFor("id:editor-status >> text:Undo · Generated image");
  await app.press("text:Redo");
  await app.waitFor("text:Showing after · none");
  await app.waitFor("id:editor-status >> text:Redo · Adjust: grayscale");
});

test("the_mac_slider_sets_an_adjustment", async () => {
  const app = await desktop();
  await app.waitFor("id:Brightness-value >> text:0");
  await app.nativeEvent("label:Brightness", "change", { value: 40 });
  await app.waitFor("text:/^Showing after · brightness \\+/");
});

test("a_slider_drag_sets_an_adjustment", async () => {
  const app = await desktop({ platform: "windows" });
  await app.waitFor("id:Brightness-value >> text:0");
  await app.drag("role:adjustable[Brightness]", { x: 60, y: 0 });
  await until(app, () => app.count("id:Brightness-value >> text:0") === 0);
  await app.waitFor("text:/^Showing after · brightness \\+/");
});

test("zoom_buttons_change_the_view_and_fit_restores_it", async () => {
  const app = await desktop();
  await app.waitFor("text:/^240 × 160 px/");
  const fitted = readoutOf(app);
  await app.press("text:Zoom in");
  const zoomed = readoutOf(app);
  expect(zoomed).not.toBe(fitted);
  await app.press("text:Fit");
  expect(readoutOf(app)).toBe(fitted);
});

test("export_writes_a_png_where_the_save_dialog_points", async () => {
  const saved: { path: string; bytes: Uint8Array }[] = [];
  const app = await desktop({
    modules: {
      "nsh/desktop": { "FileDialog.saveFile": async () => PICK_SAVE },
      "fs/promises": {
        writeFile: async (path: string, bytes: Uint8Array) => {
          saved.push({ path, bytes: Uint8Array.from(Object.values(bytes)) });
        },
      },
    },
  });
  await app.waitFor("text:/^240 × 160 px/");
  await app.press("text:Export PNG");
  await app.waitFor("text:/^Saved 240 × 160 PNG/");
  expect(saved.length).toBe(1);
  const bytes = saved[0].bytes;
  expect(String.fromCharCode(bytes[1], bytes[2], bytes[3])).toBe("PNG");
  expect(bytes.length > 240 * 160 * 4).toBe(true);
});

test("a_picked_png_opens_and_anything_else_says_why_not", async () => {
  const app = await desktop();
  const photo = Bitmap.filled(128, 64, new Uint8Array([200, 80, 40, 255])).png();
  const answers: PickFile[][] = [
    [{ name: "notes.gif", type: "image/gif", data: new Uint8Array([71, 73, 70, 56, 57, 97]) }],
    [{ name: "photo.png", type: "image/png", data: photo }],
  ];
  app.onPick(() => answers.pop() ?? null);
  await app.waitFor("text:/^240 × 160 px/");
  await app.press("text:Open image");
  await app.waitFor("text:Opened photo.png · 128 × 64");
  await app.waitFor("text:/^128 × 64 px/");
  await app.press("text:Open image");
  await app.waitFor("text:/did not open: not a PNG/");
  expect(readoutOf(app).startsWith("128 × 64 px")).toBe(true);
});

test("copy_summary_puts_the_document_on_the_clipboard", async () => {
  const app = await desktop();
  await app.waitFor("text:/^240 × 160 px/");
  await app.press("text:Copy summary");
  await app.waitFor("text:/^Copied: Image 240 × 160 px/");
  expect(String(app.clipboard())).toContain("240 × 160");
});

test("picked_jpegs_open_baseline_and_progressive_upright", async () => {
  const app = await desktop();
  const baseline = photoJpg;
  const progressive = photoProgressiveJpg;
  const answers: PickFile[][] = [
    [{ name: "turned.jpg", type: "image/jpeg", data: progressive }],
    [{ name: "photo.jpg", type: "image/jpeg", data: baseline }],
  ];
  app.onPick(() => answers.pop() ?? null);
  await app.waitFor("text:/^240 × 160 px/");
  await app.press("text:Open image");
  await app.waitFor("text:Opened photo.jpg · 128 × 64");
  await app.waitFor("id:editor-history >> text:Open photo.jpg");
  await app.press("text:Open image");
  await app.waitFor("text:Opened turned.jpg · 64 × 128");
  await app.waitFor("text:/^64 × 128 px/");
});

test("on_a_phone_the_rows_wrap_and_the_stage_fits_the_width", async () => {
  const WIDTH = 390;
  const app = await phone();
  await app.waitFor("text:/^240 × 160 px/");
  const stage = app.layout("id:editor-stage");
  expect(stage).not.toBeNull();
  if (stage === null) return;
  expect(stage.x >= 0 && stage.x + stage.width <= WIDTH).toBe(true);
  for (const id of ["editor-tools", "editor-status", "editor-size", "editor-history", "editor-canvas"]) {
    const box = app.layout(`id:${id}`);
    expect(box === null || box.x + box.width <= WIDTH + 0.5).toBe(true);
  }
  const history = app.layout("id:editor-history");
  expect(history !== null && history.y > stage.y + stage.height).toBe(true);
  const zoom = Number(readoutOf(app).split("zoom ")[1]?.replace("%", ""));
  expect(240 * zoom / 100 <= stage.width).toBe(true);
});

test("a_new_edit_drops_the_redo_steps", () => {
  let h = newHistory("Open", 0);
  h = push(h, "A", 1, IDENTITY);
  h = push(h, "B", 2, IDENTITY);
  h = undo(h);
  h = push(h, "C", 3, IDENTITY);
  expect(h.entries.map((e) => e.label)).toEqual(["Open", "A", "C"]);
  expect(canRedo(h)).toBe(false);
});

test("undo_and_redo_move_between_snapshots", () => {
  let h = newHistory("Open", 0);
  expect(canUndo(h) || canRedo(h)).toBe(false);
  h = push(h, "A", 1, IDENTITY);
  h = push(h, "B", 2, IDENTITY);
  h = undo(h);
  expect(current(h)).toBe(1);
  h = undo(h);
  expect(canUndo(h)).toBe(false);
  expect(current(h)).toBe(0);
  h = redo(h);
  h = redo(h);
  expect(canRedo(h)).toBe(false);
  expect(current(h)).toBe(2);
});

test("the_oldest_steps_fall_off_past_the_limit", () => {
  let h = newHistory("Open", 0, 3);
  for (let v = 1; v <= 5; v += 1) h = push(h, `E${v}`, v, IDENTITY);
  expect(h.entries.length).toBe(3);
  expect(h.entries[0].label).toBe("E3");
  expect(numberOf(h, 0)).toBe(3);
  expect(current(h)).toBe(5);
});

test("jumping_shows_an_entry_and_keeps_the_rest", () => {
  let h = newHistory("Open", 0, 10);
  h = push(h, "A", 1, IDENTITY);
  h = push(h, "B", 2, IDENTITY);
  h = jump(h, 0);
  expect(current(h)).toBe(0);
  expect(h.entries.length).toBe(3);
  h = jump(h, 9);
  expect(h.at).toBe(0);
});

test("on_a_wide_window_the_panels_sit_beside_the_stage", async () => {
  const app = await open("./image_editor_app.tsx", { platform: "macos", width: 1280, height: 900, clock: {} });
  await app.waitFor("id:editor-history");
  const stage = app.layout("id:editor-stage")!;
  const side = app.layout("id:editor-side")!;
  expect(side.x).toBeGreaterThan(stage.x + stage.width);
  expect(stage.height).toBeGreaterThan(440);
});
