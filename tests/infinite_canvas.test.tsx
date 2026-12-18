import { expect, open, test, type App } from "nsh/test";

async function app(): Promise<App> {
  const opened = await open("..", { platform: "linux", width: 1024, height: 768, clock: {} });
  await opened.waitFor("text:Home");
  await opened.press("id:page-infinite_canvas");
  await opened.waitFor("id:ic-count");
  return opened;
}

function readout(opened: App, matches: (text: string) => boolean): string {
  return opened.texts().find(matches) ?? "";
}

function counts(opened: App): [number, number] {
  const line = readout(opened, (text) => text.endsWith(" visible")).replaceAll(",", "");
  const nums = line
    .split(/\D+/)
    .filter((s) => s !== "")
    .map(Number);
  return [nums[0] ?? 0, nums[1] ?? 0];
}

function center(opened: App): string {
  return readout(opened, (text) => text.startsWith("center "));
}

async function runFor(opened: App, ms: number): Promise<void> {
  await opened.wait(ms);
}

test("the_size_picker_switches_the_field", async () => {
  const opened = await app();
  await opened.waitFor("text:/^5,000 notes · /");
  await opened.press("text:20k");
  await opened.waitFor("text:/^20,000 notes · /");
  await opened.press("text:1k");
  await opened.waitFor("text:/^1,000 notes · /");
});

test("a_drag_on_the_empty_board_pans", async () => {
  const opened = await app();
  await opened.waitFor("text:center 0, 0");
  await opened.drag("id:ic-board", { x: 120, y: -40 });
  await opened.waitFor("text:center -188, 63");
  expect(opened.count("id:ic-editor")).toBe(0);
});

test("the_zoom_buttons_step_the_zoom_and_reset_returns_home", async () => {
  const opened = await app();
  await opened.waitFor("text:64%");
  await opened.press("label:Zoom in");
  await opened.waitFor("text:80%");
  await opened.waitFor("text:LOD cards · zoom 80%");
  await opened.press("label:Zoom out");
  await opened.press("label:Zoom out");
  await opened.waitFor("text:LOD titles · zoom 51%");
  for (let i = 0; i < 4; i++) await opened.press("label:Zoom out");
  await opened.waitFor("text:/^LOD dots/");
  await opened.press("label:Reset view");
  await runFor(opened, 1000);
  await opened.waitFor("text:LOD cards · zoom 64%");
});

test("culling_draws_only_the_visible_notes_and_fit_shows_them_all", async () => {
  const opened = await app();
  const [total, visible] = counts(opened);
  expect(total).toBe(5000);
  expect(visible > 0 && visible < total).toBe(true);
  await opened.press("label:Fit all");
  await runFor(opened, 1000);
  await opened.waitFor("text:/^LOD dots/");
  expect(counts(opened)[1]).toBe(total);
});

test("fit_all_shows_every_note_of_the_largest_field", async () => {
  const opened = await app();
  await opened.press("text:20k");
  await opened.waitFor("text:/^20,000 notes · /");
  await opened.press("label:Fit all");
  await runFor(opened, 1000);
  await opened.waitFor("text:/^LOD dots/");
  expect(counts(opened)).toEqual([20000, 20000]);
});

test("a_tap_selects_a_note_into_the_editor_and_delete_removes_it", async () => {
  const opened = await app();
  await opened.press("id:ic-board");
  expect(opened.count("id:ic-editor")).toBe(0);
  await opened.press("text:Random note");
  await runFor(opened, 200);
  expect(center(opened).endsWith("· flying")).toBe(true);
  await runFor(opened, 1000);
  expect(center(opened).includes("flying")).toBe(false);
  await opened.press("id:ic-board");
  await opened.waitFor("id:ic-editor");
  await opened.waitFor("text:/^Note #\\d+$/");
  const title = opened.value("id:ic-title") ?? "";
  expect(title.includes(" ")).toBe(true);
  await opened.type("id:ic-title", " v2");
  expect((opened.value("id:ic-title") ?? "").endsWith("v2")).toBe(true);
  await opened.press("id:ic-board");
  await opened.keyboard.press("Delete");
  await opened.waitFor("text:/^4,999 notes · /");
  expect(opened.count("id:ic-editor")).toBe(0);
});

test("a_double_tap_and_the_button_add_notes", async () => {
  const opened = await app();
  await opened.press("label:Add note");
  await opened.waitFor("text:/^5,001 notes · /");
  await opened.waitFor("text:Note #5001");
  expect(opened.value("id:ic-title")).toBe("New note 5001");
  await opened.press("label:Delete selected");
  await opened.waitFor("text:/^5,000 notes · /");
  await opened.press("id:ic-board");
  await opened.press("id:ic-board");
  await opened.waitFor("text:/^5,001 notes · /");
});

test("a_drag_on_a_note_moves_it_and_not_the_camera", async () => {
  const opened = await app();
  await opened.press("text:Random note");
  await runFor(opened, 1000);
  const before = center(opened);
  await opened.drag("id:ic-board", { x: 90, y: 30 });
  await opened.waitFor("id:ic-editor");
  expect(center(opened)).toBe(before);
  const moved = readout(opened, (text) => text.startsWith("Note #"));
  await opened.press("id:ic-board");
  const after = opened.texts().find((text) => text.startsWith("Note #"));
  expect(after).not.toBe(moved);
});

test("keys_on_the_focused_board_zoom_and_pan", async () => {
  const opened = await app();
  await opened.press("id:ic-board");
  await opened.keyboard.press("plus");
  await opened.waitFor("text:80%");
  await opened.keyboard.press("-");
  await opened.waitFor("text:64%");
  await opened.keyboard.press("ArrowLeft");
  await opened.waitFor("text:center -125, 0");
  await opened.keyboard.press("ArrowDown");
  await opened.waitFor("text:center -125, 125");
  await opened.keyboard.press("0");
  await runFor(opened, 1000);
  await opened.waitFor("text:center 0, 0");
});

test("control_wheel_zooms_about_the_pointer_and_the_wheel_pans", async () => {
  const opened = await app();
  await opened.wheel("id:ic-board", { x: 0, y: 50 });
  await opened.waitFor("text:center 0, 78");
  await opened.keyboard.down("Control");
  await opened.wheel("id:ic-board", { x: 0, y: -50 });
  await opened.keyboard.up("Control");
  await opened.waitFor("text:106%");
  await opened.waitFor("text:center 0, 78");
});

test("a_press_on_the_minimap_moves_the_camera", async () => {
  const opened = await app();
  await opened.waitFor("text:center 0, 0");
  await opened.press("id:ic-minimap", { position: { x: 12, y: 12 } });
  const moved = center(opened);
  expect(moved).not.toBe("center 0, 0");
  const nums = moved.replace("center ", "").split(", ").map(Number);
  expect(nums.length === 2 && (nums[0] ?? 0) < 0 && (nums[1] ?? 0) < 0).toBe(true);
  await opened.waitFor("text:64%");
});

test("next_cluster_frames_a_cluster_and_the_hud_toggles", async () => {
  const opened = await app();
  await opened.press("text:Next cluster");
  await runFor(opened, 1000);
  const [total, visible] = counts(opened);
  expect(visible >= 10 && visible < total).toBe(true);
  expect(center(opened)).not.toBe("center 0, 0");
  await opened.press("text:HUD");
  await opened.waitFor("id:ic-hud", { state: "gone" });
  await opened.press("text:HUD");
  await opened.waitFor("id:ic-hud");
});

test("select_mode_drags_out_a_box_that_selects_notes", async () => {
  const opened = await app();
  await opened.press("text:Select");
  await opened.press("label:Zoom out");
  await opened.press("label:Zoom out");
  await opened.press("label:Zoom out");
  await opened.drag("id:ic-board", { x: 450, y: 350 });
  await opened.waitFor("text:/^([2-9]|[1-9]\\d+) notes selected$/");
});
